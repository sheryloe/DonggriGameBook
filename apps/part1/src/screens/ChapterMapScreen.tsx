import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { resolvePart1RuntimeAssetUrl } from "@donggrol/app-runtime/part1-assets";
import { useGameStore } from "../store/gameStore";
import type { MapNode } from "../types/game";
import { contentLoader } from "../loaders/contentLoader";
import { AXIS_VS_STAT_FIRST_MOVE_TAIL, AXIS_VS_STAT_SHORT, chapterLabel, routeShiftText, routeValueLabel, strainThresholdFromEndingTable, withSubjectParticle, withTopicParticle } from "../utils/koreanLabels";
import { AxisStatNote } from "../components/HUD";
import { EndingCompass, goalBarText, goalNextStep, goalPlaceOf, ROUTE_MOVE_ENDING_NAMES_PHONE, RouteGoalPanel, routeMoveEndingLine, useEndingMatrix, useRouteGoal } from "../components/EndingCompass";
import { eventRunner } from "../engine/eventRunner";
import { playChoiceSelect, playMapLocked, playMapTravel, unlockAudio } from "../utils/audio";
import { startPart1Bgm } from "../utils/bgm";
import { applyFrameTone, runFrameCue, SIGNAL_CUT_MS } from "../utils/frameFx";
import { describeDeadline, getActiveDeadlines, getItemUseEffect, isRestEligibleNode, PART1_DEADLINES } from "../utils/survival";
import { getSafehouseRestAvailability, recoveryWarningText, REST_OPTIONS, restAdvice } from "../utils/safehouseRest";
import { itemUseHelpsNow } from "../utils/itemUseAvailability";
import { markInteraction } from "../utils/telemetry";
import { checkConditions, describeConditions } from "../engine/conditions";
import { fastestMapRouteHours, findReachableMapPath, layoutChapterMap } from "../utils/chapterMapLayout";
import { isItemEligibleForChapter } from "../utils/itemSemantics";
import { canDeferTravelTarget, deadlineApproach, deadlineClockText, deadlineLeadStep, deadlineShortName, expiredDeadlineEventRoute, expiryClosedKeyEvents, requestsClosedByMove, requiredGoalStep, requiredObjectiveEventIdsAt, requiredObjectivePlaces, requiredObjectivesClosedByMove } from "../utils/deadlineEventPolicy";
import { buildLastChoiceSelectorModel } from "../utils/lastChoiceSelector";
import { resolveChoiceTimeCost } from "../utils/choiceEconomy";
import { getQuestStates } from "../utils/questState";
import "../styles/map-polish.css";

// UI polish 2026-10-03 (gamer review 41/49): from this canvas width up, the map is laid out in two dimensions on the
// painting's own 16:9 frame instead of the phone's tall column — the whole chapter fits one desktop screen and the
// drawing is no longer cover-cropped to a narrow vertical slice.
const WIDE_MAP_MIN_WIDTH = 720;
/** r243: the widths whose map head folds to one row (r242 folded 340px and below). Phones up to 480px; map-polish.css uses the same number. */
const MAP_HEAD_FOLD_QUERY = "(max-width: 480px)";
const WIDE_MAP_NODE_WIDTH = 152;
// r125 review 44 (2026-10-03): a deadline turned 「임박」 only in its last six hours, and CH01's first clock was usually lost
// inside that window. The map, HUD, choice cards and safehouse now all warn from eight hours (presentation only — the
// deadline itself is unchanged).
const DEADLINE_URGENT_HOURS = 8;
// r125 review 29: from this 감염 위험 level a contaminating move says where it takes the gauge before the move.
// r284: 60 before; two evaluated runs died of infection in chapter 4 with one move between the first warning and the end.
const INFECTION_WARN_AT = 50;
// r284: from here the board says in one line what lowers it.
const INFECTION_NOTE_AT = 40;

type WideMapPoint = { x: number; y: number; height: number };

function layoutWideChapterMap(nodes: readonly MapNode[], width: number, heights: Readonly<Record<string, number>>) {
  const nodeWidth = WIDE_MAP_NODE_WIDTH;
  const padding = 14;
  const gapX = 24;
  const gapY = 20;
  const artHeight = Math.round((width * 9) / 16);
  const points: Record<string, WideMapPoint> = {};
  if (!nodes.length) return { width, height: artHeight, nodeWidth, points };
  const heightOf = (nodeId: string) => heights[nodeId] ?? 112;
  const xs = nodes.map((node) => node.coordinates.x);
  const ys = nodes.map((node) => node.coordinates.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const tallest = Math.max(...nodes.map((node) => heightOf(node.node_id)));
  const usableWidth = Math.max(0, width - nodeWidth - padding * 2);
  const usableHeight = Math.max(0, artHeight - tallest - padding * 2);
  // Same deterministic order as the phone layout; chapter data order is untouched.
  const ordered = [...nodes].sort((a, b) =>
    a.coordinates.y - b.coordinates.y || a.coordinates.x - b.coordinates.x || a.node_id.localeCompare(b.node_id),
  );
  const placed = ordered.map((node) => ({
    id: node.node_id,
    authoredX: node.coordinates.x,
    height: heightOf(node.node_id),
    x: padding + nodeWidth / 2 + (maxX === minX ? 0.5 : (node.coordinates.x - minX) / (maxX - minX)) * usableWidth,
    y: padding + tallest / 2 + (maxY === minY ? 0.5 : (node.coordinates.y - minY) / (maxY - minY)) * usableHeight,
  }));
  const minCenterX = padding + nodeWidth / 2;
  const maxCenterX = width - padding - nodeWidth / 2;
  // Settle cards in authored top-to-bottom order: a card that lands on an earlier one steps aside when that is the
  // shorter way out, stays on the canvas and does not land on another earlier card; otherwise it moves down. Earlier
  // cards never move, so the authored up/down reading of the chapter survives and the field only grows downward.
  // r154: a step sideways used to be taken without looking at the other earlier cards, so a card wedged between a tall
  // card on its right and a card on its left was pushed back and forth until the 200 passes ran out and stayed on top
  // of one of them (CH02 with the deadline lines on, 288px 「배수문 통제실」 over 「폐선착장」).
  const landsOnEarlier = (index: number, x: number, y: number) => {
    const card = placed[index];
    for (let k = 0; k < index; k += 1) {
      const other = placed[k];
      if (nodeWidth + gapX - Math.abs(x - other.x) > 0.5 && (other.height + card.height) / 2 + gapY - Math.abs(y - other.y) > 0.5) return true;
    }
    return false;
  };
  for (let pass = 0; pass < 200; pass += 1) {
    let moved = false;
    for (let j = 0; j < placed.length; j += 1) {
      for (let i = 0; i < j; i += 1) {
        const earlier = placed[i];
        const card = placed[j];
        const dx = card.x - earlier.x;
        const overlapX = nodeWidth + gapX - Math.abs(dx);
        const down = earlier.y + (earlier.height + card.height) / 2 + gapY - card.y;
        const up = card.y + (earlier.height + card.height) / 2 + gapY - earlier.y;
        if (overlapX <= 0.5 || down <= 0.5 || up <= 0.5) continue;
        moved = true;
        const direction = dx !== 0 ? Math.sign(dx) : card.authoredX >= earlier.authoredX ? 1 : -1;
        const sideX = card.x + direction * overlapX;
        if (overlapX < down * 0.8 && sideX >= minCenterX - 0.5 && sideX <= maxCenterX + 0.5 && !landsOnEarlier(j, sideX, card.y)) card.x = sideX;
        else card.y += down;
      }
    }
    if (!moved) break;
  }
  for (const point of placed) points[point.id] = { x: point.x, y: point.y, height: point.height };
  return {
    width,
    height: Math.max(artHeight, ...placed.map((point) => point.y + point.height / 2 + padding)),
    nodeWidth,
    points,
  };
}

/** 「앞선 단서: 청음」 names an earlier scene by its title; say where that scene is so the lock points at a place.
 *  UI polish 2026-10-03 (r124 review 42/50): the place named was sometimes the very node carrying the lock
 *  (「먼저 「라인 준비」(패키지 분류 메인홀)」 on 패키지 분류 메인홀). A step on the same node now reads 「이곳 「라인 준비」」,
 *  the locked event never names itself, and when nothing nameable is left the reason falls back to a plain sentence. */
function lockReasonWithPlace(
  reason: string,
  events: ReadonlyArray<{ title?: string; node_id?: string }>,
  nodes: readonly MapNode[],
  here?: { nodeId?: string | null; selfTitles?: readonly string[]; maxNames?: number },
): string {
  return reason.replace(/(앞선 단서|지난 기회): ([^·—]+?)(?=$| · )/gu, (_whole, kind: string, names: string) => {
    const parts = names.split(" 또는 ").map((part) => part.replace(/^(앞선 단서|지난 기회): /u, "").trim());
    // 「앞선 단서 필요」 is an alternative with no name of its own; keep it as "another earlier step", never as a quoted name.
    const unnamed = parts.filter((name) => /^(앞선 단서 필요|지난 기회)$/u.test(name)).length;
    const named = parts.filter((name) => !/^(앞선 단서 필요|지난 기회)$/u.test(name));
    const labelled = named.filter((name) => !(here?.selfTitles ?? []).includes(name)).map((name) => {
      const event = events.find((entry) => entry.title === name);
      if (event && here?.nodeId && event.node_id === here.nodeId) return `이곳 「${name}」`;
      const place = event ? nodes.find((node) => node.node_id === event.node_id)?.name : null;
      return place ? `「${name}」(${place})` : `「${name}」`;
    });
    if (labelled.length === 0) {
      if (named.length === 0) return _whole;
      return kind === "지난 기회" ? "이미 지나간 기회가 필요합니다" : "이 장의 앞선 일을 먼저 마쳐야 합니다";
    }
    // Independent rescore r142 (2026-10-21): on a node card the 「또는」 list ran to five lines and its tail was cut mid-name at 375
    // (4 of 9 cards). A card now names at most `maxNames` and counts the rest (「… 외 3가지」), so the sentence is whole and short;
    // the aria-label still carries every alternative.
    const shown = labelled.slice(0, here?.maxNames ?? labelled.length);
    const hidden = labelled.length - shown.length;
    const list = shown.join(" 또는 ") + (hidden > 0 ? ` 외 ${hidden + unnamed}가지` : unnamed ? " 또는 다른 앞선 행동" : "");
    return kind === "지난 기회" ? `놓친 기회 ${list}` : `먼저 ${list}`;
  });
}

/** r208 (closeout B): the card's lock sentence ran 4-8 lines against a 3-line clamp. The card keeps one place name per requirement and counts the rest;
 *  the tooltip, the aria-label and the fold below the map keep the whole sentence (lockReasonWithPlace). */
function compactLockReason(reason: string, lockedTitles: readonly string[]): string {
  const parts = reason.split(" · ").map((part) => part.trim()).filter(Boolean);
  const named: { prefix: string; names: string[]; extra: number }[] = [];
  const others: string[] = [];
  let genericEarlier = 0;
  for (const part of parts) {
    const prefix = /^(먼저|놓친 기회) /u.exec(part)?.[1];
    if (!prefix) {
      // 「판교 진입권 1개 필요」 next to a locked 「판교 진입권」 says the same thing twice; the generic 「앞선 일」 sentence is the tail of the count below.
      const needItem = /^(.+?) \d+개 필요$/u.exec(part)?.[1];
      if (needItem && lockedTitles.some((title) => title.includes(needItem))) continue;
      if (part === "이 장의 앞선 일을 먼저 마쳐야 합니다") { genericEarlier += 1; continue; }
      others.push(part.replace("이미 지나간 기회가 필요합니다", "지난 기회 필요"));
      continue;
    }
    const body = part.slice(prefix.length + 1);
    const names = [...body.matchAll(/「([^」]+)」/gu)].map((match) => match[1]);
    const extra = Number(/ 외 (\d+)가지/u.exec(body)?.[1] ?? 0) + (/ 또는 다른 앞선 행동/u.test(body) ? 1 : 0);
    if (names.length === 0) others.push(part);
    else named.push({ prefix, names, extra });
  }
  const first = named[0];
  const namedText = first ? `${first.prefix} 「${first.names[0]}」${(() => { const rest = named.reduce((sum, entry) => sum + entry.names.length + entry.extra, 0) - 1 + genericEarlier; return rest > 0 ? ` 외 ${rest}` : ""; })()}` : genericEarlier > 0 ? "앞선 일 먼저" : "";
  return [namedText, ...others].filter(Boolean).join(" · ");
}

/** 「필요: 손전등 1개 필요」 said 필요 twice. */
function needText(reason: string): string {
  return reason.replace(/ 필요$/u, "").replace(/ 필요( 또는 |, )/gu, "$1");
}

const CH_BG: Record<string, string> = {
  CH01: "/generated/images/bg_ch01_yeouido_ash_secondary.webp",
  CH02: "/generated/images/bg_ch02_flooded_market_secondary.webp",
  CH03: "/generated/images/bg_ch03_jamsil_vertical_secondary.webp",
  CH04: "/generated/images/bg_ch04_munjeong_logistics_secondary.webp",
  CH05: "/generated/images/bg_ch05_pangyo_server_secondary.webp",
};

type ChapterMapAsset = {
  src: string;
  candidates: ReadonlyArray<{ src: string; width: number }>;
};

const CH_MAP: Record<string, ChapterMapAsset> = {
  CH01: {
    src: "/generated/images/map_ch01_yeouido_routes_v02.webp",
    candidates: [
      { src: "/generated/images/map_ch01_yeouido_routes_v02-480w.webp", width: 480 },
      { src: "/generated/images/map_ch01_yeouido_routes_v02-768w.webp", width: 768 },
      { src: "/generated/images/map_ch01_yeouido_routes_v02-1280w.webp", width: 1280 },
      { src: "/generated/images/map_ch01_yeouido_routes_v02.webp", width: 1672 },
    ],
  },
  CH02: {
    src: "/generated/images/map_ch02_flooded_market_routes_v02.webp",
    candidates: [
      { src: "/generated/images/map_ch02_flooded_market_routes_v02-480w.webp", width: 480 },
      { src: "/generated/images/map_ch02_flooded_market_routes_v02-768w.webp", width: 768 },
      { src: "/generated/images/map_ch02_flooded_market_routes_v02-1280w.webp", width: 1280 },
      { src: "/generated/images/map_ch02_flooded_market_routes_v02.webp", width: 1672 },
    ],
  },
  CH03: {
    src: "/generated/images/map_ch03_jamsil_vertical_routes_v02.webp",
    candidates: [
      { src: "/generated/images/map_ch03_jamsil_vertical_routes_v02-480w.webp", width: 480 },
      { src: "/generated/images/map_ch03_jamsil_vertical_routes_v02-768w.webp", width: 768 },
      { src: "/generated/images/map_ch03_jamsil_vertical_routes_v02-1280w.webp", width: 1280 },
      { src: "/generated/images/map_ch03_jamsil_vertical_routes_v02.webp", width: 1672 },
    ],
  },
  CH04: {
    src: "/generated/images/map_ch04_munjeong_logistics_routes_v02.webp",
    candidates: [
      { src: "/generated/images/map_ch04_munjeong_logistics_routes_v02-480w.webp", width: 480 },
      { src: "/generated/images/map_ch04_munjeong_logistics_routes_v02-768w.webp", width: 768 },
      { src: "/generated/images/map_ch04_munjeong_logistics_routes_v02-1280w.webp", width: 1280 },
      { src: "/generated/images/map_ch04_munjeong_logistics_routes_v02.webp", width: 1672 },
    ],
  },
  CH05: {
    src: "/generated/images/map_ch05_pangyo_server_routes_v02.webp",
    candidates: [
      { src: "/generated/images/map_ch05_pangyo_server_routes_v02-480w.webp", width: 480 },
      { src: "/generated/images/map_ch05_pangyo_server_routes_v02-768w.webp", width: 768 },
      { src: "/generated/images/map_ch05_pangyo_server_routes_v02-1280w.webp", width: 1280 },
      { src: "/generated/images/map_ch05_pangyo_server_routes_v02.webp", width: 1672 },
    ],
  },
};

/** eventRunner.enterNode adds a quarter of the travel contamination (rounded up) to the infection risk. */
function travelInfectionNote(contamination: number): string {
  const infection = Number(contamination) > 0 ? Math.ceil(Number(contamination) * 0.25) : 0;
  return infection > 0 ? ` → 감염 위험 +${infection}` : "";
}

// 「이동 2시간 · 소음 +0 · 오염 +0」: a cost of zero is not a cost; name only what the move spends.
function travelCostText(cost: { time: number; noise: number; contamination: number }): string {
  return [
    `이동 ${cost.time}시간`,
    cost.noise ? `소음 ${cost.noise > 0 ? "+" : ""}${cost.noise}` : null,
    cost.contamination ? `오염 ${cost.contamination > 0 ? "+" : ""}${cost.contamination}` : null,
  ].filter(Boolean).join(" · ") + travelInfectionNote(cost.contamination);
}

// A confirmation is valid only while its warning is visible between the HUD and the mobile bar.
// Recheck on the second tap too, because scrolling or a taller HUD can cover it in the meantime.
function revealMoveWarning(warning: HTMLElement | null): boolean {
  if (!warning) return false;
  const hud = document.querySelector<HTMLElement>(".hud-container");
  const bar = document.querySelector<HTMLElement>(".map-screen-mobile-next");
  const top = hud && getComputedStyle(hud).position !== "static" ? Math.max(0, hud.getBoundingClientRect().bottom) + 6 : 6;
  const bottom = bar?.offsetHeight && bar.dataset.mapMobileNext === "shown"
    ? Math.min(window.innerHeight - 8, bar.getBoundingClientRect().top - 6)
    : window.innerHeight - 8;
  const rect = warning.getBoundingClientRect();
  // Very large fonts on a short landscape screen may need the whole available band.
  if (Math.min(bottom, rect.bottom) - Math.max(top, rect.top) >= Math.min(rect.height, bottom - top) - 1) return true;
  const delta = rect.bottom > bottom ? rect.bottom - bottom : rect.top - top;
  window.scrollBy({ top: Math.sign(delta) * Math.ceil(Math.abs(delta)), behavior: "instant" });
  return false;
}

/** 「감염 위험 62% → 63% · 100%면 기록이 끝납니다」 when a contaminating move lands the gauge at INFECTION_WARN_AT or more. */
function travelInfectionWarning(cost: { contamination: number } | undefined, infectionNow: number): string | null {
  const contamination = Number(cost?.contamination) || 0;
  if (contamination <= 0) return null;
  const after = Math.min(100, Math.ceil(infectionNow + Math.ceil(contamination * 0.25)));
  if (after < INFECTION_WARN_AT) return null;
  return after >= 100 ? `감염 위험 ${Math.ceil(infectionNow)}% → 100% · 이 이동으로 기록이 끝납니다` : `감염 위험 ${Math.ceil(infectionNow)}% → ${after}% · 100%면 기록이 끝납니다`;
}

// UI polish 2026-10-03 (gamer review 43): the same cost as short chips — the hours first and largest, so a 150px card
// no longer wraps 「이동 3시간 · 소음 +2 · 오염 +3 · 감염 위험 +1」 over three ragged lines. The card's label keeps the sentence.
function TravelCostChips({ cost, infectionNow = 0 }: { cost: { time: number; noise: number; contamination: number }; infectionNow?: number }) {
  const contamination = Number(cost.contamination) || 0;
  const noise = Number(cost.noise) || 0;
  const infection = contamination > 0 ? Math.ceil(contamination * 0.25) : 0;
  const infectionAfter = Math.min(100, Math.ceil(infectionNow + infection));
  const infectionWarn = infection > 0 && infectionAfter >= INFECTION_WARN_AT;
  return (
    <span className="map-cost-chips" aria-hidden="true">
      <span className="map-cost-chip map-cost-chip--time">이동 {cost.time}시간</span>
      {noise ? <span className="map-cost-chip">소음 {noise > 0 ? "+" : ""}{noise}</span> : null}
      {contamination ? <span className="map-cost-chip">오염 {contamination > 0 ? "+" : ""}{contamination}</span> : null}
      {infection ? <span className={`map-cost-chip map-cost-chip--infection${infectionWarn ? " is-danger" : ""}`} data-map-node-risk={infectionWarn ? "infection" : undefined}>→ 감염 위험 +{infection}{infectionWarn ? ` (${infectionAfter}%)` : ""}</span> : null}
    </span>
  );
}

// r249 (r248 grading row 25): the folded bar paragraph at 340px and below carries the core of the first-move sentence instead of only 「결말이 읽는 값」 (facts as lastAxisWhat: the ending table reads the route values, a later choice
// overwrites them, 부상·감염 위험·오염·시간 are separate numbers). The full sentence and the four values stay behind 「펼치기 ▾」.
const AXIS_FIRST_MOVE_BAR_CORE = "결말이 달라질 수 있음 · 뒤에 고른 카드가 다시 바꿈";
/** r249: the only two places with no event picture of their own showed the chapter background (the map's own backdrop). Literal paths so the media
 *  closure collects them: YD-01 is the scheduling room its safehouse already shows (SafehouseScreen.tsx), JS-01 the low-floor arcade lobby. */
const NODE_ART_OVERRIDES: Record<string, string> = {
  "YD-01": "/generated/images/bg_ch01_hub_scheduling_room_v01.webp",
  "JS-01": "/generated/images/bg_ch03_lowfloor_arcade_lobby_v01.webp",
};

/** Gamer review 89/48/82 (r182): every place on a chapter map gets its own picture. A node's candidates are the art keys its events use, most used
 *  first (ties by key). The old rule took each node's first candidate alone, so two places whose events share a key (CH02 NR-06 sluice room and NR-07
 *  culvert both led with bg_dongjak_culvert on a 6-6 tie; CH04 MJ-02 and MJ-03 with bg_cold_warehouse) showed one picture twice. Now the places with the
 *  fewest candidates choose first, each takes its first candidate whose resolved picture no other place holds, and only a place with nothing left
 *  repeats its top pick. Candidates are compared by the picture they resolve to, since two keys can alias one file. */
function assignNodeArt(
  chapter: { nodes: Array<{ node_id: string }>; events: Array<{ node_id: string; presentation?: { art_key?: string | null } | null }> },
  resolve: (artKey: string | null) => string | null,
): Map<string, string | null> {
  const candidates = new Map<string, string[]>();
  for (const node of chapter.nodes) {
    const counts = new Map<string, number>();
    for (const event of chapter.events) {
      const key = event.node_id === node.node_id ? event.presentation?.art_key : null;
      if (key && /^(bg_|p1_ch)/u.test(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    candidates.set(node.node_id, [...counts.entries()].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0])).map(([key]) => key));
  }
  const order = chapter.nodes.map((node, index) => ({ id: node.node_id, index })).sort((left, right) => candidates.get(left.id)!.length - candidates.get(right.id)!.length || left.index - right.index);
  const taken = new Set<string>();
  const assigned = new Map<string, string | null>();
  for (const { id } of order) {
    const keys = candidates.get(id)!;
    const options = keys.length > 0 ? keys : [NODE_ART_OVERRIDES[id] ?? null];
    const free = options.find((key) => { const url = resolve(key); return url !== null && !taken.has(url); });
    const key = free !== undefined ? free : options[0];
    const url = resolve(key);
    if (url) taken.add(url);
    assigned.set(id, url);
  }
  return assigned;
}

/** Gamer review 89/49 (2026-10-20): the 16:9 picture filled the thumbnail box with no horizontal room, so a different object-position
 *  changed nothing. The picture is now zoomed 1.7x inside a clipping frame, around a point that is stable per node id
 *  (x 22..78%, y 30..70%), so neighbouring places show different parts of the scene. */
function thumbFocus(nodeId: string): { x: number; y: number } {
  // Independent rescore r142 (2026-10-21): the string hash moved x by 1 point per node and left y identical on a whole chapter, so
  // neighbours (and nodes sharing one source picture) showed the same slice (correlation 0.72-0.80). The number at the end of the id
  // (YD-03 → 3) walks a low-discrepancy sequence instead: consecutive nodes land far apart (closest pair on a chapter ≈ 11 points).
  const ordinal = /(\d+)\s*$/u.exec(nodeId);
  if (ordinal) {
    const n = Number(ordinal[1]);
    const frac = (value: number) => value - Math.floor(value);
    return { x: 22 + Math.round(56 * frac(0.5 + n * 0.7548776662466927)), y: 30 + Math.round(40 * frac(0.5 + n * 0.5698402909980532)) };
  }
  let hash = 7;
  for (let index = 0; index < nodeId.length; index += 1) hash = (hash * 31 + nodeId.charCodeAt(index)) >>> 0;
  return { x: 22 + (hash % 57), y: 30 + (Math.floor(hash / 57) % 41) };
}


function useFirstMapNote(chapterReady: boolean) {
  const key = "donggri-part1-map-note-seen-v2";
  const ref = useRef<HTMLParagraphElement>(null);
  const [show] = useState(() => {
    try { return localStorage.getItem(key) !== "1"; } catch { return true; }
  });
  useEffect(() => {
    if (!chapterReady || !ref.current || typeof IntersectionObserver === "undefined") return;
    const hud = document.querySelector<HTMLElement>(".hud-container");
    const hudHeight = hud && ["sticky", "fixed"].includes(getComputedStyle(hud).position) ? hud.offsetHeight : 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.99) return;
      try { localStorage.setItem(key, "1"); } catch { /* The note will appear again next visit. */ }
      observer.disconnect();
    }, { rootMargin: `-${hudHeight}px 0px 0px`, threshold: 0.99 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [chapterReady, key, show]);
  return show ? ref : null;
}

// r231: writes the 「axis sentence was shown」 flag after the screen committed (not while rendering: a StrictMode double render would read its own write and drop the sentence it is about to show). Nothing is stored in the save.
const AxisExplainedMarker: React.FC = () => {
  useEffect(() => { try { localStorage.setItem("donggri-part1-axis-explained-v1", "1"); } catch { /* the sentence just shows again next time */ } }, []);
  return null;
};

// r245: the same kind of flag for the line that names the endings a route move brought closer or pushed away (written after the commit that drew the line; this browser only, nothing in the save).
const AXIS_ENDING_SHOWN_KEY = "donggri-part1-axis-ending-v1";
const AxisEndingMarker: React.FC = () => {
  useEffect(() => { try { localStorage.setItem(AXIS_ENDING_SHOWN_KEY, "1"); } catch { /* the line just shows again at the next move */ } }, []);
  return null;
};

const NODE_KIND_WORD: Record<string, string> = { combat: "전투", search: "탐색", story: "기록", safehouse: "은신처" };
export const ChapterMapScreen: React.FC = () => {
  const store = useGameStore();
  // r234: the axis-vs-numbers note inside 「이동 규칙 더 보기」 is mounted (and its once-per-browser flag written) only after that fold is opened.
  const [helpFoldOpens, setHelpFoldOpens] = useState(0);
  // r231 (rubric 10): the first time a route axis value moves, the map bar says what the axis is (one sentence); from then on the 「방금」 line only carries the short tail 「결말이 읽는 값」. Read once per mount, written at the first arrival that shows a move (this browser only, nothing in the save).
  const [axisExplainedBefore] = useState(() => { try { return localStorage.getItem("donggri-part1-axis-explained-v1") === "1"; } catch { return false; } });
  const [axisEndingShownBefore] = useState(() => { try { return localStorage.getItem(AXIS_ENDING_SHOWN_KEY) === "1"; } catch { return false; } });
  const { currentChapterId, currentNodeId, visitedNodes, elapsedHours, fieldActionBudget, pendingTravel } = store;
  const chapter = contentLoader.getChapter(currentChapterId ?? "");
  const mapNoteRef = useFirstMapNote(Boolean(chapter));
  const goalId = useRouteGoal();
  const travelPath = chapter && pendingTravel?.chapterId === chapter.chapter_id
    ? findReachableMapPath(chapter.nodes, currentNodeId, pendingTravel.targetNodeId, (requires) => checkConditions(requires, store))
    : [];
  const nextTravelNodeId = travelPath[1] ?? null;
  const currentNode = chapter?.nodes.find((node) => node.node_id === currentNodeId);
  const targetIsHere = Boolean(chapter && pendingTravel?.chapterId === chapter.chapter_id && pendingTravel.targetNodeId === currentNodeId);
  const openableHere = (currentNode?.event_ids ?? []).some((eventId) => !store.completedEvents.includes(eventId) && eventRunner.canOpenEvent(eventId));
  // r269 (Fable check S4): the goal search and the 「this move closes N required goals」 count ran again on every render, once per place on the board (CH02-CH05 11-17ms, CH01 38ms in Node).
  // They read only the chapter, the current place and the record, so they are kept until one of those changes; a render for the confirm step, the canvas size or a fold reuses them.
  const closedByMove = useMemo(() => {
    const counted = new Map<string, number>();
    return (toNodeId: string): number => {
      if (!chapter) return 0;
      let closed = counted.get(toNodeId);
      if (closed === undefined) { closed = requiredObjectivesClosedByMove(chapter, currentNodeId, toNodeId, store); counted.set(toNodeId, closed); }
      return closed;
    };
  }, [chapter, currentNodeId, store]);
  // r279: side requests under way that a move ends; same caching as the required goals above.
  const requestsClosedBy = useMemo(() => {
    const counted = new Map<string, string[]>();
    const requests = chapter ? getQuestStates(chapter, store).filter((entry) => entry.quest.kind !== "main" && entry.status === "active")
      .map((entry) => ({ title: entry.quest.title, objectiveIds: entry.objectives.filter((objective) => !objective.completed).map((objective) => objective.objectiveId) })) : [];
    return (toNodeId: string): string[] => {
      if (!chapter) return [];
      let closed = counted.get(toNodeId);
      if (!closed) { closed = requestsClosedByMove(chapter, currentNodeId, toNodeId, store, requests); counted.set(toNodeId, closed); }
      return closed;
    };
  }, [chapter, currentNodeId, store]);
  // A prerequisite can be lost even when the scene itself gives no objective item (CH03 generator).
  const travelLoss = chapter && nextTravelNodeId ? closedByMove(nextTravelNodeId) : 0;
  const requiredEventId = chapter && openableHere && !targetIsHere
    ? requiredObjectiveEventIdsAt(chapter, currentNodeId, store, (eventId) => eventRunner.canOpenEvent(eventId))[0]
    : undefined;
  // r267: the highlight follows the unfinished required goals. The story's own move target keeps it only while it is one of those goals, while the player stands on it, or when no goal can be worked on.
  const goalStep = useMemo(
    () => (chapter ? requiredGoalStep(chapter, currentNodeId, store, (eventId) => eventRunner.canOpenEvent(eventId), pendingTravel?.chapterId === chapter.chapter_id ? pendingTravel.targetNodeId : null) : null),
    [chapter, currentNodeId, store, pendingTravel],
  );
  const targetOpensHere = Boolean(targetIsHere && pendingTravel && eventRunner.canOpenEvent(pendingTravel.eventId));
  const requiredLead = goalStep && !targetOpensHere && !(goalStep.goalNodeId === pendingTravel?.targetNodeId && goalStep.stepNodeId === nextTravelNodeId) ? goalStep : null;
  // r276: a deadline with little time to spare, or one the next move would make late, goes before the required goals (the route is searched once per record).
  const runningDeadlines = chapter ? getActiveDeadlines(store, chapter.chapter_id) : [];
  const deadlineLead = chapter && !targetOpensHere
    ? deadlineLeadStep(chapter, currentNodeId, store, runningDeadlines, closedByMove, Boolean(goalStep?.here)) : null;
  // r279: the aimed path's next place. With required goals open they lead (a headless run that takes them first fills all 15 and reaches each of the five endings); once none is left to work on, the path itself is the next action.
  // r297: the ending table arrives after the first map of a loaded save; read without it, the button followed the story's target away from the place it named one press later.
  const endingMatrix = useEndingMatrix();
  const routeStep = useMemo(() => (chapter && goalId && chapter.chapter_id !== "CH01"
    ? goalNextStep(endingMatrix, goalId, { stats: store.stats, flags: store.flags, inventory: store.inventory }, goalPlaceOf(store)) : null), [chapter, endingMatrix, goalId, store]);
  const routeLead = useMemo(() => {
    if (!chapter || !routeStep || deadlineLead || goalStep || targetOpensHere) return null;
    for (const nodeId of routeStep.nodeIds) {
      if (nodeId === currentNodeId) {
        const eventId = routeStep.hereEventIds.find((id) => eventRunner.canOpenEvent(id));
        if (eventId) return { objectiveId: "route-goal", goalNodeId: nodeId, stepNodeId: nodeId, here: true, eventId, finalNodeId: nodeId };
        continue;
      }
      const step = findReachableMapPath(chapter.nodes, currentNodeId, nodeId, (requires) => checkConditions(requires, store))[1];
      // Only the next place is named: the path's own place can still be unseen.
      if (step && closedByMove(step) === 0) return { objectiveId: "route-goal", goalNodeId: step, stepNodeId: step, here: false, eventId: null, finalNodeId: nodeId };
    }
    return null;
  }, [chapter, routeStep, deadlineLead, goalStep, targetOpensHere, currentNodeId, closedByMove, store]);
  // r285: a rest puts the story's target aside. With every required goal done and no target, the button named the safehouse's optional list for ever; the way out of the chapter leads instead.
  const exitLead = useMemo(() => {
    if (!chapter || deadlineLead || goalStep || routeLead || pendingTravel?.chapterId === chapter.chapter_id || chapter.exit_node_ids?.includes(currentNodeId ?? "")) return null;
    if (openableHere && !isRestEligibleNode(chapter.chapter_id, currentNode)) return null;
    const left = requiredObjectivePlaces(chapter, store, currentNodeId);
    if (left.unfinished !== left.closed) return null;
    for (const exitId of chapter.exit_node_ids ?? []) {
      const step = findReachableMapPath(chapter.nodes, currentNodeId, exitId, (requires) => checkConditions(requires, store))[1];
      if (step && closedByMove(step) === 0) return { objectiveId: "chapter-exit", goalNodeId: exitId, stepNodeId: step, here: false };
    }
    return null;
  }, [chapter, currentNode, currentNodeId, deadlineLead, goalStep, routeLead, pendingTravel, openableHere, closedByMove, store]);
  const goalLead = deadlineLead ? { objectiveId: deadlineLead.questId, goalNodeId: deadlineLead.goalNodeId, stepNodeId: deadlineLead.stepNodeId, here: deadlineLead.here } : requiredLead ?? routeLead ?? exitLead;
  const leadIsExit = Boolean(goalLead && goalLead === exitLead);
  const leadIsRoute = Boolean(goalLead && goalLead === routeLead);
  /** The gold place is also where the aimed path goes next: one line says both. */
  const routeSamePlace = Boolean(routeStep && (goalLead ? leadIsRoute || routeStep.nodeIds.includes(goalLead.goalNodeId) : routeStep.nodeIds.includes(pendingTravel?.targetNodeId ?? "")));
  const requiredHere = goalLead ? goalLead.here : Boolean(requiredEventId || (travelLoss > 0 && openableHere));
  const expiredTravel = chapter && pendingTravel?.chapterId === chapter.chapter_id
    ? expiredDeadlineEventRoute(pendingTravel.eventId, store) : null;
  const autoFocusNodeId = goalLead ? goalLead.stepNodeId
    : requiredHere || travelLoss > 0 || expiredTravel ? currentNodeId : nextTravelNodeId ?? currentNodeId;

  useEffect(() => {
    applyFrameTone(currentChapterId);
    void startPart1Bgm({ chapterId: currentChapterId, screen: "map" });
  }, [currentChapterId]);

  const canvasRef = useRef<HTMLDivElement>(null);
  const lastAutoFocusKey = useRef<string | null>(null);
  const [confirmMoveTo, setConfirmMoveTo] = useState<string | null>(null);
  // r281: the 「다음 행동」 button asks in its own place before a move that costs something for good.
  const [askNext, setAskNext] = useState<string | null>(null);
  const [bagShownAt, setBagShownAt] = useState<string | null>(null);
  // r281: a place card shows two warnings; this opens the rest on every card.
  const [allWarnings, setAllWarnings] = useState(false);
  const moveWarningRef = useRef<HTMLElement | null>(null);
  const [canvasSize, setCanvasSize] = useState<{ width: number; heights: Record<string, number> }>({ width: 360, heights: {} });
  // r233 (rubric 25): on the column board the places the player cannot step to yet fold into one row under the toolbar (the board then shows where the player stands and where it can go); the row opens them in place.
  const [lockedOpen, setLockedOpen] = useState(false);
  const measureCanvasRef = useRef<(() => void) | null>(null);
  const lastMeasuredRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const measure = () => {
      const width = canvas.clientWidth;
      if (!width) return;
      const heights = Object.fromEntries(Array.from(canvas.querySelectorAll<HTMLElement>("[data-map-node-id]")).map((element) => [element.dataset.mapNodeId!, element.offsetHeight]));
      const signature = `${width}:${JSON.stringify(heights)}`;
      if (lastMeasuredRef.current === signature) return;
      lastMeasuredRef.current = signature;
      setCanvasSize((previous) => previous.width === width && JSON.stringify(previous.heights) === JSON.stringify(heights) ? previous : { width, heights });
    };
    lastMeasuredRef.current = null;
    measureCanvasRef.current = measure;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    canvas.querySelectorAll("[data-map-node-id]").forEach((node) => observer.observe(node));
    return () => { observer.disconnect(); measureCanvasRef.current = null; };
  }, [chapter?.chapter_id]);
  // r199 (rescore r197 row 41): a travel goal (and the deadline/cost lines that follow a store change) grows the far card
  // in one commit, but the ResizeObserver only reports it a frame later, so for one or two frames that card sat on its
  // neighbour. Measuring right after every commit re-lays the map out before the browser paints. setCanvasSize is only
  // called when the measured width/heights differ from the last measurement (calling it with an unchanged value from an
  // effect without dependencies loops until React throws "Maximum update depth exceeded").
  useLayoutEffect(() => {
    measureCanvasRef.current?.();
  });

  // r228 (eval r227 rows 25/36): below 1200px the info panel (place name + description) stacks under the whole board, so a mid-chapter arrival (the player's own place somewhere in the middle of the board) showed the place's description
  // hundreds of px under the window (5 of 13 arrivals had it in view). On those widths the current place's description is drawn inside its own node card (the same .map-current-description element, drawn once), so wherever the card is on screen its
  // description is too; the info panel keeps the name and the status lines. The wide layout (info panel beside the board) is unchanged.
  const [compactMap, setCompactMap] = useState(() => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(max-width: 1199px)").matches : false));
  useEffect(() => {
    const query = window.matchMedia?.("(max-width: 1199px)");
    if (!query) return undefined;
    const update = () => setCompactMap(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  // r242 (r241 report ⑧, Codex rubric 33/25): at 320 the board's head (rule line 34px, 「이동 규칙 더 보기」 46px, the 「다음 행동」 panel about 190px, the route line 68px) is 372-490px tall, so at 4 of the 33 places with somewhere to go
  // (YD-03, YD-07, MJ-04, MJ-07) no card the player can move to was 60 % inside the first window. At 340px and below those four rows fold behind one row that names the next action and a 44px 「펼치기」 button
  // (aria-expanded; one press shows all of them, nothing is removed). The rows stay in the DOM (map-polish.css hides them), so the map's aria-describedby text and the refs keep working. 360px and wider never render the row.
  // r243 (USER-20261206-P1-R243-NARROW-READING, rubric 25/33): the fold was for 340px and below; at 360x740 the head still stood 482px and MJ-04 / MJ-07 had no reachable card 60 % inside the first window. Every phone width (480px and
  // below, the same line the event screen's phone rules use: 360, 375, 412, 430) now gets the same one row + 「펼치기」; wider layouts never render it.
  const [narrowHead, setNarrowHead] = useState(() => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(MAP_HEAD_FOLD_QUERY).matches : false));
  useEffect(() => {
    const query = window.matchMedia?.(MAP_HEAD_FOLD_QUERY);
    if (!query) return undefined;
    const update = () => setNarrowHead(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);
  const [headOpen, setHeadOpen] = useState(false);
  const headFolded = narrowHead && !headOpen;
  const headFoldRowRef = useRef<HTMLDivElement>(null);
  // r281: a required or deadline scene stands on this place; the arrival scroll reads it.
  const openHereFirst = useRef(false);
  openHereFirst.current = requiredHere;

  useLayoutEffect(() => {
    if (confirmMoveTo) {
      revealMoveWarning(moveWarningRef.current);
      // On narrow WebKit screens the card can shift after the mobile bar collapses.
      const frame = window.requestAnimationFrame(() => revealMoveWarning(moveWarningRef.current));
      return () => window.cancelAnimationFrame(frame);
    }
    if (!autoFocusNodeId || !canvasSize.width || Object.keys(canvasSize.heights).length === 0) return;
    const heightSignature = Object.entries(canvasSize.heights)
      .sort(([first], [second]) => first.localeCompare(second))
      .map(([nodeId, height]) => `${nodeId}:${height}`)
      .join("|");
    const focusKey = `${currentChapterId ?? "none"}:${currentNodeId ?? "none"}:${pendingTravel?.chapterId ?? "none"}:${pendingTravel?.targetNodeId ?? "none"}:${autoFocusNodeId ?? "none"}:${canvasSize.width}:${heightSignature}`;
    if (lastAutoFocusKey.current === focusKey) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const compactLandscape = window.matchMedia?.("(max-height: 600px) and (orientation: landscape)").matches;
    // r229 (eval r228 rows 25/43): a map that opens at the top of the page (every arrival, 「이어하기」 included) used to start its arrival scroll 180 ms after the first measurement and animate it, so the place's own card and its
    // description were out of the window for about a second (0/48 resumes inside the window 0.5 s after the press, 28/48 at 0.8 s). The first settle now runs sooner (90 ms: the panels above the board have finished growing by then, the bar
    // under the window is measured) and jumps; because the panels can still grow a little, the settle is checked again 220 ms later (a jump of our own is not mistaken for the player's scroll) and corrects with a jump too.
    const freshAtTop = window.scrollY < 4;
    if (window.matchMedia("(max-width: 375px) and (orientation: portrait)").matches &&
        currentChapterId === "CH01" && currentNodeId === chapter?.entry_node_id && visitedNodes.length <= 1) {
      lastAutoFocusKey.current = focusKey;
      return;
    }
    let settleTimer = 0;
    let firstScrollY: number | null = null;
    const settle = (attempt: number) => {
      const button = Array.from(canvasRef.current?.querySelectorAll<HTMLButtonElement>("[data-map-node-id]") ?? []).find((element) => element.dataset.mapNodeId === autoFocusNodeId);
      if (!button) return;
      // The player scrolled in the meantime: their position wins.
      if (firstScrollY !== null && Math.abs(window.scrollY - firstScrollY) > 2) return;
      firstScrollY = window.scrollY;
      lastAutoFocusKey.current = focusKey;
      if (openHereFirst.current) {
        const head = Array.from(document.querySelectorAll<HTMLElement>(".map-head-fold-row, #map-next-action")).find((element) => element.offsetHeight > 0);
        const hudNow = document.querySelector<HTMLElement>(".hud-container");
        const under = (hudNow && getComputedStyle(hudNow).position !== "static" ? Math.max(0, hudNow.getBoundingClientRect().bottom) : 0) + 8;
        if (head) {
          const headTop = head.getBoundingClientRect().top;
          if (headTop < under || headTop > window.innerHeight / 2) window.scrollTo({ top: Math.max(0, window.scrollY + headTop - under), behavior: "auto" });
          firstScrollY = window.scrollY;
          if (attempt < 2) settleTimer = window.setTimeout(() => settle(attempt + 1), 220);
          return;
        }
      }
      const rect = button.getBoundingClientRect();
      // UI polish 2026-10-03 (gamer review 41/42): centring the node always scrolled the 「다음 행동」 summary off a
      // desktop screen even when the node was already in view. Now the next stop and the player's own place are kept in
      // view together when they fit: a view that already shows them is left alone, otherwise the board is shown from
      // its heading or scrolled just far enough; only when they cannot fit together is the next stop centred. The
      // panels above the map can still grow for a moment after mount, so a settled view is checked once more.
      // r129 review 52 (2026-10-12): at 375 the sticky HUD wraps to two rows and can end lower than --hud-height says;
      // the measured bottom of a sticky HUD wins so a node is never scrolled under it.
      const hudVar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--hud-height")) || 80;
      const hudElement = document.querySelector<HTMLElement>(".hud-container");
      const hudBottom = hudElement && getComputedStyle(hudElement).position !== "static" ? Math.max(0, hudElement.getBoundingClientRect().bottom) : 0;
      const hudHeight = Math.max(hudVar, hudBottom);
      const visibleTop = hudHeight + 8;
      // The phone's 「다음 행동」 bar covers the bottom of the screen once the page scrolls; keep places above it.
      const nextBar = document.querySelector<HTMLElement>(".map-screen-mobile-next");
      const nextBarHeight = nextBar && getComputedStyle(nextBar).display !== "none" ? nextBar.offsetHeight + 12 : 0;
      const visibleBottom = window.innerHeight - 8 - nextBarHeight;
      const currentButton = currentNodeId && currentNodeId !== autoFocusNodeId
        ? Array.from(canvasRef.current?.querySelectorAll<HTMLButtonElement>("[data-map-node-id]") ?? []).find((element) => element.dataset.mapNodeId === currentNodeId)
        : undefined;
      const currentRect = currentButton?.getBoundingClientRect();
      const unionTop = Math.min(rect.top, currentRect?.top ?? rect.top);
      const unionBottom = Math.max(rect.bottom, currentRect?.bottom ?? rect.bottom);
      const unionFits = unionBottom - unionTop <= visibleBottom - visibleTop;
      let spanTop = unionFits ? unionTop : rect.top;
      let spanBottom = unionFits ? unionBottom : rect.bottom;
      let spanOk = unionFits;
      // r228 (eval r227 rows 25/36): the player's own card carries the place's description (compact layouts), so it is always kept on screen: when the next stop and the own card do not fit together, the own card wins (the 「다음 행동」 bar names the next move).
      if (!unionFits && currentRect && currentRect.height > 0 && currentRect.height <= visibleBottom - visibleTop) {
        spanTop = currentRect.top;
        spanBottom = currentRect.bottom;
        spanOk = true;
      }
      // r233 (rubric 48): the board toolbar (내 위치 보기 / 이곳 사건 열기 / 이동 목표 보기) must not end up half under the sticky HUD (axe target-size: partially obscured; seen at 360x740 once the board got shorter).
      // The page moves a few pixels so the toolbar sits wholly under the HUD (when the places keep their room) or wholly below it (when they still fit); otherwise the position is left alone.
      const foldedHeadToggleRect = (): DOMRect | undefined => document.querySelector<HTMLElement>('.map-board-heading[data-map-head-fold="closed"] [data-map-head-fold-toggle="true"]')?.getBoundingClientRect();
      const cutByHudOrWindowTop = (control: { top: number; bottom: number }, by: number): boolean => {
        const top = control.top - by;
        const bottom = control.bottom - by;
        return (top < hudHeight + 2 && bottom > hudHeight - 1) || (top < 0 && bottom > 0);
      };
      const clearOfToolbarStraddle = (candidateTop: number): number => {
        const toolbar = document.querySelector<HTMLElement>(".map-board-tools button");
        if (!toolbar) return candidateTop;
        const shift = candidateTop - window.scrollY;
        const toolRect = toolbar.getBoundingClientRect();
        // r242: 340px and below, the folded head's 「펼치기」 button stands above the toolbar (a warning row can stand between them) and was cut by the HUD the same way (first r242 preview, 320 run, chapter-2 arrival:
        // axe target-size, 64x19px left). While the head is folded both buttons are checked, each on its own (wholly under the HUD inside the window, wholly below it, or scrolled away), and the nearest position
        // within 240px where neither is cut is taken: further down when the places keep their room under the HUD, back up when they still fit above the bar. Wider layouts never have the button and use the rule below unchanged.
        const foldRect = foldedHeadToggleRect();
        if (foldRect) {
          const clear = (by: number) => !cutByHudOrWindowTop(toolRect, by) && !cutByHudOrWindowTop(foldRect, by);
          if (clear(shift)) return candidateTop;
          for (let distance = 1; distance <= 240; distance += 1) {
            if (spanTop - (shift + distance) >= hudHeight + 4 && clear(shift + distance)) return candidateTop + distance;
            if (candidateTop - distance >= 0 && spanBottom - (shift - distance) <= visibleBottom && clear(shift - distance)) return candidateTop - distance;
          }
          return candidateTop;
        }
        const toolTop = toolRect.top - shift;
        const toolBottom = toolRect.bottom - shift;
        // r234 (rubric 48): a toolbar that is wholly under the HUD but runs off the top of the window (e.g. -6..38px at 320x640, a board folded to two or three cards) is still 「partially obscured」 to axe (the HUD's cards do not tile the strip: smallest free space 13.7px, serious, seen once in a 320 full run).
        // It is moved wholly above the window (scrolled away) or, when the places would not keep their room, wholly below the HUD.
        const runsOffTop = toolTop < 0 && toolBottom > 0;
        if (!(toolTop < hudHeight && toolBottom > hudHeight) && !runsOffTop) return candidateTop;
        const hide = runsOffTop ? toolBottom + 1 : toolBottom - hudHeight + 1;
        const reveal = hudHeight + 2 - toolTop;
        if (spanTop - shift - hide >= hudHeight + 4 && candidateTop + hide >= 0) return candidateTop + hide;
        if (spanBottom - shift + reveal <= visibleBottom && candidateTop - reveal >= 0) return candidateTop - reveal;
        return candidateTop;
      };
      // r242: 340px and below. With the head folded the arrival scroll starts from a shorter page, and at one of the 33 places with somewhere to go (NR-06: own card 236px, one card above, one below, 405px between the HUD and the bar)
      // the toolbar rule above pushed the page 48px further and left both cards under 60 % (49 % and 29 %). When no card the player can move to is 60 % inside the band between the HUD and the fixed bar, the nearest scroll
      // position (searched 200px either way) is taken where one is, the own card stays whole in the band and neither button is cut by the HUD or the window's top. Positions that already show such a card are left alone.
      // r243 (rubric 25): at 4 of the 33 places of r242 (NR-04, NR-05, NR-06, PG-04 at 320) the card that counted as seen had its name row under the HUD (65-79 % of the card showed, but not what it is called). A card now counts only
      // when 60 % of it and its whole name row are in the band. The nearest position that shows such a card is searched first with the own card whole in the band, then with the own card's top and 70 % of it kept (its name and the start of
      // its description stay; the page gives the lower end of the own card to the name of the place the player can go to). When neither exists the r242 rule (60 % of a card, name or not) decides as before.
      const keepReachableInView = (candidateTop: number): number => {
        if (!window.matchMedia?.(MAP_HEAD_FOLD_QUERY).matches) return candidateTop;
        const shift = candidateTop - window.scrollY;
        const cards = Array.from(canvasRef.current?.querySelectorAll<HTMLButtonElement>("button[data-map-node-id].reachable:not(.current):not(:disabled)") ?? []).map((element) => ({ card: element.getBoundingClientRect(), name: element.querySelector<HTMLElement>(".map-node-name")?.getBoundingClientRect() })).filter((entry) => entry.card.height > 0);
        if (cards.length === 0) return candidateTop;
        const bandTop = hudHeight;
        // the bar's top edge once it is up: its height plus the gap its CSS keeps under it (10px at these widths)
        const bandBottom = nextBar && nextBarHeight > 0 ? window.innerHeight - nextBar.offsetHeight - (parseFloat(getComputedStyle(nextBar).bottom) || 0) : window.innerHeight;
        const seen = (cardRect: DOMRect, by: number) => (Math.min(cardRect.bottom - by, bandBottom) - Math.max(cardRect.top - by, bandTop)) / cardRect.height;
        const named = (entry: { card: DOMRect; name?: DOMRect }, by: number, share: number, edge = 1) => seen(entry.card, by) >= share && (!entry.name || entry.name.height <= 0 || (entry.name.top - by >= bandTop + edge && entry.name.bottom - by <= bandBottom - edge));
        if (cards.some((entry) => named(entry, shift, 0.6))) return candidateTop;
        const own = currentRect ?? (autoFocusNodeId === currentNodeId ? rect : undefined);
        const toolRect = document.querySelector<HTMLElement>(".map-board-tools button")?.getBoundingClientRect();
        const foldRect = foldedHeadToggleRect();
        const ownWhole = (by: number) => !own || own.height > bandBottom - bandTop - 6 || (own.top - by >= bandTop + 4 && own.bottom - by <= bandBottom - 2);
        // r244 (r243 report ⑥-5): the own card exactly inside the band (no spare pixels) still counts as whole; r243 went straight from 「whole with 4px above and 2px below」 to 「70 % of it」 and at NR-04 / PG-04 (320) left 3-5px of the own card behind the bar.
        const ownJustWhole = (by: number) => !own || own.height > bandBottom - bandTop || (own.top - by >= bandTop && own.bottom - by <= bandBottom);
        const ownTopKept = (by: number) => !own || (own.top - by >= bandTop + 4 && seen(own, by) >= 0.7);
        const controlsClear = (by: number) => !((toolRect && cutByHudOrWindowTop(toolRect, by)) || (foldRect && cutByHudOrWindowTop(foldRect, by)));
        const search = (fits: (by: number) => boolean): number | null => {
          for (let distance = 1; distance <= 200; distance += 1) {
            if (window.scrollY + shift - distance >= 0 && fits(shift - distance)) return candidateTop - distance;
            if (fits(shift + distance)) return candidateTop + distance;
          }
          return null;
        };
        const withName = search((by) => cards.some((entry) => named(entry, by, 0.62)) && ownWhole(by) && controlsClear(by))
          ?? search((by) => cards.some((entry) => named(entry, by, 0.61, 0.5)) && ownJustWhole(by) && controlsClear(by))
          ?? search((by) => cards.some((entry) => named(entry, by, 0.62)) && ownTopKept(by) && controlsClear(by));
        if (withName !== null) return withName;
        if (cards.some((entry) => seen(entry.card, shift) >= 0.6)) return candidateTop;
        return search((by) => cards.some((entry) => seen(entry.card, by) >= 0.62) && ownWhole(by) && controlsClear(by)) ?? candidateTop;
      };
      // r246 (USER-20261206-P1-R246-FOLD-LINES, r245 report ⑥-1): a folded row with the 「방금」 line (73-139px with the ending line in r245) was scrolled behind the HUD at six chapter-5 arrivals (360 and 375), because the arrival scroll
      // keeps room for the bar under the window, and the bar is taller on exactly those arrivals. While that row is in the window the bar is not drawn, so the cards have the window down to its bottom edge. When the position the rules above
      // chose would put the row behind the HUD, the nearest position that keeps the whole row under the HUD is taken instead, if there the span the rules wanted, the own card (whole) and at least as many named reachable cards as before all
      // stand between the HUD and the window's bottom edge. Otherwise the chosen position stays and the bar says the same lines (see the observer below). Rows without a 「방금」 line are never moved by this.
      const keepMovedLinesInView = (candidateTop: number): number => {
        const row = document.querySelector<HTMLElement>('.map-board-heading[data-map-head-fold="closed"] [data-map-head-fold-row="true"]');
        if (!row || !row.querySelector('[data-map-head-fold-axis="true"]')) return candidateTop;
        const rowRect = row.getBoundingClientRect();
        const shift = candidateTop - window.scrollY;
        if (rowRect.height <= 0 || rowRect.top - shift >= hudHeight + 2) return candidateTop;
        const wantedTop = Math.max(0, Math.floor(window.scrollY + rowRect.top - hudHeight - 4));
        if (wantedTop >= candidateTop) return candidateTop;
        const by = wantedTop - window.scrollY;
        const bandTop = hudHeight;
        const bandBottom = window.innerHeight - 4;
        const barTop = nextBar && nextBarHeight > 0 ? window.innerHeight - nextBar.offsetHeight - (parseFloat(getComputedStyle(nextBar).bottom) || 0) : window.innerHeight;
        const cards = Array.from(canvasRef.current?.querySelectorAll<HTMLButtonElement>("button[data-map-node-id].reachable:not(.current):not(:disabled)") ?? []).map((element) => ({ card: element.getBoundingClientRect(), name: element.querySelector<HTMLElement>(".map-node-name")?.getBoundingClientRect() })).filter((entry) => entry.card.height > 0);
        const namedCount = (offset: number, bottom: number) => cards.filter((entry) => (Math.min(entry.card.bottom - offset, bottom) - Math.max(entry.card.top - offset, bandTop)) / entry.card.height >= 0.6 && (!entry.name || entry.name.height <= 0 || (entry.name.top - offset >= bandTop + 1 && entry.name.bottom - offset <= bottom - 1))).length;
        const own = currentRect ?? (autoFocusNodeId === currentNodeId ? rect : undefined);
        if (own && (own.top - by < bandTop + 4 || own.bottom - by > bandBottom)) return candidateTop;
        if (spanOk && (spanTop - by < bandTop + 4 || spanBottom - by > bandBottom)) return candidateTop;
        const namedHere = namedCount(by, bandBottom);
        if (cards.length > 0 && (namedHere === 0 || namedHere < namedCount(shift, barTop))) return candidateTop;
        const toolRect = document.querySelector<HTMLElement>(".map-board-tools button")?.getBoundingClientRect();
        if (toolRect && cutByHudOrWindowTop(toolRect, by)) return candidateTop;
        return wantedTop;
      };
      if (spanTop >= visibleTop && spanBottom <= visibleBottom) {
        const keptTop = keepMovedLinesInView(keepReachableInView(clearOfToolbarStraddle(window.scrollY)));
        if (Math.abs(keptTop - window.scrollY) >= 1) { window.scrollTo({ top: keptTop, behavior: "auto" }); firstScrollY = window.scrollY; }
        if (attempt < 2) settleTimer = window.setTimeout(() => settle(attempt + 1), 420);
        return;
      }
      const boardTop = canvasRef.current?.closest(".map-board")?.getBoundingClientRect().top;
      const top = boardTop !== undefined && spanBottom - boardTop <= visibleBottom - visibleTop
        ? Math.max(0, window.scrollY + boardTop - visibleTop)
        : spanOk
          ? Math.max(0, window.scrollY + (spanBottom > visibleBottom ? spanBottom - visibleBottom : spanTop - visibleTop))
          : Math.max(0, window.scrollY + rect.top - Math.max(visibleTop, (window.innerHeight - rect.height) / 2));
      const jump = reduceMotion || compactLandscape || (freshAtTop && attempt <= 1);
      window.scrollTo({ top: keepMovedLinesInView(keepReachableInView(clearOfToolbarStraddle(top))), behavior: jump ? "auto" : "smooth" });
      if (jump && freshAtTop && attempt === 0) { firstScrollY = window.scrollY; settleTimer = window.setTimeout(() => settle(1), 220); }
    };
    settleTimer = window.setTimeout(() => settle(0), compactLandscape ? 0 : freshAtTop ? 90 : 180);
    return () => window.clearTimeout(settleTimer);
  }, [canvasSize.heights, canvasSize.width, currentChapterId, currentNodeId, chapter?.entry_node_id, visitedNodes.length, pendingTravel, autoFocusNodeId, confirmMoveTo]);

  const nodeMoveInFlightRef = React.useRef(false);
  const nodeMoveTimerRef = React.useRef<number | null>(null);
  // Gamer review 76: a press on a locked place made no sound. A disabled button never fires click, so the canvas listens
  // for the pointer press instead and answers with a dull knock when it landed on a locked node. Navigation is untouched.
  const lockedCueAtRef = React.useRef(0);
  const handleCanvasPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    const direct = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button[data-map-node-id]") : null;
    const hit = direct ?? document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLButtonElement>("button[data-map-node-id]") ?? null;
    if (!hit || !hit.disabled) return;
    const now = performance.now();
    if (now - lockedCueAtRef.current < 220) return;
    lockedCueAtRef.current = now;
    // codex review 2026-10-11: after a tab resume the context can still be suspended; resume first so the first tap is heard.
    void unlockAudio().then(() => playMapLocked(), () => playMapLocked());
  };
  // Gamer review 64: a map press that opened nothing (locked event, travel target elsewhere, nothing left here) only wrote to
  // the survival log, which the map never shows — the press looked dead. The result of the press is said on the map.
  const [mapNotice, setMapNotice] = React.useState<string | null>(null);
  React.useEffect(() => () => {
    if (nodeMoveTimerRef.current !== null) window.clearTimeout(nodeMoveTimerRef.current);
    document.body.classList.remove("signal-transition");
  }, []);
  React.useEffect(() => { setMapNotice(null); }, [currentChapterId]);
  React.useEffect(() => { setAskNext(null); }, [currentChapterId, currentNodeId]);
  // UI polish 2026-10-03 (gamer review 42/64): on a phone the map is a long column and the 「다음 행동」 summary scrolls
  // away the moment the page centres the current place. A slim bar keeps it on screen while the summary is out of view.
  const primaryActionRef = useRef<HTMLElement>(null);
  const [summaryOutOfView, setSummaryOutOfView] = useState(false);
  const showNextBar = summaryOutOfView && !confirmMoveTo;
  // r248 (USER-20261206-P1-R248-BOSS-STAMP, r247 grading row 25): 「펼치기 ▾」 of the bar's route paragraph (see barAxesFold below); it folds again at every arrival.
  const [barAxesOpen, setBarAxesOpen] = useState(false);
  useEffect(() => { setBarAxesOpen(false); }, [currentNodeId]);
  // r215 (F4): the bar's measured height (it grows with the recovery / strain lines and on narrow widths) is the room the page keeps under its last strip (map-polish.css).
  const [mapBarElement, setMapBarElement] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!mapBarElement) return undefined;
    const root = document.documentElement;
    const apply = () => root.style.setProperty("--map-bar-height", `${Math.ceil(mapBarElement.offsetHeight)}px`);
    apply();
    if (typeof ResizeObserver === "undefined") return () => root.style.removeProperty("--map-bar-height");
    const observer = new ResizeObserver(apply);
    observer.observe(mapBarElement);
    return () => { observer.disconnect(); root.style.removeProperty("--map-bar-height"); };
  }, [mapBarElement]);
  // r246: the watched lines change with the choice that was just made (the row is drawn again with or without them)
  const foldMovedKey = `${store.lastChoiceSequence ?? 0}:${store.lastChoiceReceipt?.axisMutations?.map((mutation) => `${mutation.key}=${String(mutation.after)}`).join(",") ?? ""}:${axisEndingShownBefore ? 1 : 0}:${contentLoader.getChapter("CH05") ? 1 : 0}`;
  useEffect(() => {
    // r242: while the head is folded (340px and below) the 「다음 행동」 panel is not drawn, so the row that stands for it is the one watched; the fixed bar then appears only once that row has scrolled away, as before.
    const element = headFolded ? headFoldRowRef.current : primaryActionRef.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    // r246 (r245 report ⑥-1): a folded row that carries the 「방금」 line (and the ending line) counted as 「in view」 while it stood behind the sticky HUD, so at six chapter-5 arrivals (360 and 375) neither the row nor the bar showed the line.
    // For such a row the lines themselves are watched against the window below the HUD: as soon as one of them is not wholly there the bar (which carries the same words) comes up. Rows without those lines are watched as before.
    const movedLines = headFolded ? Array.from(element.querySelectorAll<HTMLElement>('[data-map-head-fold-axis="true"], [data-map-head-fold-ending="true"]')) : [];
    if (movedLines.length > 0) {
      const hud = document.querySelector<HTMLElement>(".hud-container");
      const hudBottom = hud && getComputedStyle(hud).position !== "static" ? Math.max(0, Math.ceil(hud.getBoundingClientRect().bottom)) : 0;
      const whole = new Map<Element, boolean>();
      const linesObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) whole.set(entry.target, entry.isIntersecting && entry.intersectionRatio >= 0.98);
        setSummaryOutOfView(movedLines.some((line) => whole.get(line) === false));
      }, { threshold: [0, 0.5, 0.98, 1], rootMargin: `-${hudBottom}px 0px 0px 0px` });
      movedLines.forEach((line) => linesObserver.observe(line));
      return () => linesObserver.disconnect();
    }
    // r281: the button itself is watched, below the HUD: a row half behind it left no button to press on the screen.
    const hudNow = document.querySelector<HTMLElement>(".hud-container");
    const covered = hudNow && getComputedStyle(hudNow).position !== "static" ? Math.max(0, Math.ceil(hudNow.getBoundingClientRect().height)) : 0;
    const observer = new IntersectionObserver(([entry]) => setSummaryOutOfView(entry.intersectionRatio < 0.9), { threshold: [0, 0.9], rootMargin: `-${covered}px 0px 0px 0px` });
    observer.observe(element.querySelector<HTMLElement>("[data-map-do-next]") ?? element);
    return () => observer.disconnect();
  }, [chapter?.chapter_id, headFolded, foldMovedKey]);
  // r212 (item 3): the 「누적 부담 N / 기준」 line reads its threshold from the chapter 5 ending table, which a run loads only when chapter 4 ends. Once any strain has built up the table is fetched here (a failed fetch changes nothing: the line just stays out).
  const [, setEndingTableReady] = useState(false);
  const strainBuilt = Number(store.stats["route.strain"] ?? 0) > 0;
  // r245: the ending table is also read for the line that names the endings a route move brought closer (lastAxisEnding below), so it is loaded when the choice just made moved a route value and that line has not been shown in this browser yet.
  const routeJustMoved = !axisEndingShownBefore && Boolean(store.lastChoiceReceipt?.axisMutations?.some((mutation) => mutation.kind === "route" && mutation.before !== mutation.after && typeof mutation.after === "string"));
  useEffect(() => {
    if ((!strainBuilt && !routeJustMoved) || contentLoader.getChapter("CH05")) return undefined;
    let cancelled = false;
    contentLoader.ensureChapter("CH05").then(() => { if (!cancelled) setEndingTableReady(true); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [strainBuilt, routeJustMoved]);

  if (!chapter) {
    return <main className="screen-container screen-center"><p className="muted-copy glitch-text" data-text="지도 자료가 손상되었습니다.">지도 자료가 손상되었습니다.</p></main>;
  }

  const wideMap = canvasSize.width >= WIDE_MAP_MIN_WIDTH;
  // The fold keeps the player's own place, every place open from here and the move target; everything else (still locked, or no road from here) is one row. Wide boards keep the whole drawing.
  const foldOpenFrom = new Set<string>((chapter.nodes.find((node) => node.node_id === currentNodeId)?.connections ?? []).filter((connection) => checkConditions(connection.requires, store)).map((connection) => connection.to));
  if (!currentNodeId) foldOpenFrom.add(chapter.entry_node_id);
  const foldTargetId = pendingTravel?.chapterId === chapter.chapter_id ? pendingTravel.targetNodeId : null;
  const foldableNodes = wideMap ? [] : chapter.nodes.filter((node) => node.node_id !== currentNodeId && !foldOpenFrom.has(node.node_id) && node.node_id !== foldTargetId);
  const foldActive = foldableNodes.length > 0 && !lockedOpen;
  const shownNodes = foldActive ? chapter.nodes.filter((node) => !foldableNodes.includes(node)) : chapter.nodes;
  // r275: one way on from here. That place stands first and the full width; the place the player is at stands under it.
  const onlyWay = foldActive && currentNodeId && foldOpenFrom.size === 1 && shownNodes.length === 2 ? shownNodes.find((node) => node.node_id !== currentNodeId && foldOpenFrom.has(node.node_id)) ?? null : null;
  const mapLayout = wideMap
    ? layoutWideChapterMap(shownNodes, canvasSize.width, canvasSize.heights)
    : layoutChapterMap(shownNodes, canvasSize.width, canvasSize.heights, foldActive ? { ySpread: 0, stack: onlyWay ? [onlyWay.node_id, currentNodeId!] : undefined } : undefined);
  // The chapter is settled when an END_ route was taken, or when the player stands on an exit node
  // with nothing left to open there (the "지도에서 보완" dead end): offer the way back to the result.
  // r253: a key scene that a missed deadline has shut for good (「청음」 after the 31 hours of 「배수문 진단」, the exit behind it) is read as closed, not as 「먼저 이곳 「배수문 점검」」.
  // Before a deadline expires nothing is closed and every reason is eventRunner's own sentence.
  const expiryClosed = expiryClosedKeyEvents(chapter, store);
  const readLockedKeyEvents = (node: MapNode | undefined) => eventRunner.lockedKeyEvents(chapter, node).map((entry) => {
    const why = expiryClosed.get(entry.eventId);
    return why
      ? { ...entry, closed: true, reason: why.direct ? `「${why.label}」 기한이 지나 더는 열 수 없음` : `「${why.viaTitle}」 사건이 「${why.label}」 기한 만료로 닫혀 더는 열 수 없음`, short: why.direct ? `「${why.label}」 기한이 지나 더는 열 수 없음` : `「${why.viaTitle}」 닫힘(「${why.label}」 기한 지남)` }
      : { ...entry, closed: false, short: entry.reason };
  });
  const lockedKeyEvents = readLockedKeyEvents(currentNode);
  const lockedKeyAllClosed = lockedKeyEvents.length > 0 && lockedKeyEvents.every((entry) => entry.closed);
  const exitNodeSettled = Boolean(currentNode && chapter.exit_node_ids?.includes(currentNode.node_id)
    && lockedKeyEvents.length === 0
    && (currentNode.event_ids ?? []).every((eventId) => store.completedEvents.includes(eventId) || !eventRunner.canOpenEvent(eventId)));
  // What 「이곳 사건 열기」 will actually do on a held exit: open what is left here first, or take the loss exit.
  // r220: a fight cut short by a reload is reopened by the resume gate (eventRunner.resumeInterruptedFight), so this note now covers a boss fight that was lost and is retried from the map.
  // r215 (gap #3): the fight itself is not saved. A resume in the middle of one lands here with the event still named and not completed; opening it again starts the fight from its first state
  // (stamina, injury, spent supplies stay as they were), and the cost of entering the scene is charged again (measured: noise +1 on the patrol ambush). Said only when the map can reopen that event.
  const interruptedFight = store.currentEventId ? chapter.events.find((entry) => entry.event_id === store.currentEventId && entry.combat && !store.completedEvents.includes(entry.event_id) && (currentNode?.event_ids ?? []).includes(entry.event_id) && eventRunner.canOpenEvent(entry.event_id)) : undefined;
  const interruptedCostLabels: Record<string, string> = { noise: "소음", contamination: "오염", injury: "부상", infection: "감염 위험" };
  const interruptedCosts = (interruptedFight?.on_enter_effects ?? []).filter((effect) => effect.op === "add_stat" && interruptedCostLabels[effect.target] && Number(effect.value ?? 0) > 0).map((effect) => `${interruptedCostLabels[effect.target]} +${Number(effect.value)}`).join(", ");
  const interruptedFightNote = interruptedFight ? `끝내지 못한 교전이 이곳에 남아 있습니다. 이곳 사건을 열면 교전은 처음 상태로 다시 열립니다. 쓴 물자·부상은 그대로${interruptedCosts ? `이고, 사건에 들어설 때 드는 ${withTopicParticle(interruptedCosts)} 다시 더해집니다` : "입니다"}.` : null;
  const canReturnToResult = exitNodeSettled || chapter.events.some((event) => store.completedEvents.includes(event.event_id)
    && (event.next_event_id?.startsWith("END_")
      || Boolean(event.choices?.length && event.choices.every((choice) => choice.next_event_id?.startsWith("END_")))));
  const connectionByTarget = new Map((currentNode?.connections ?? []).map((connection) => [connection.to, connection]));
  const reachableIds = new Set<string>(
    (currentNode?.connections ?? [])
      .filter((connection) => checkConditions(connection.requires, store))
      .map((connection) => connection.to),
  );
  if (!currentNodeId) reachableIds.add(chapter.entry_node_id);
  const bgPath = CH_BG[chapter.chapter_id];
  const bgImage = bgPath ? resolvePart1RuntimeAssetUrl(bgPath) : undefined;
  const mapAsset = CH_MAP[chapter.chapter_id];
  const mapImage = mapAsset ? resolvePart1RuntimeAssetUrl(mapAsset.src) : undefined;
  // r205 (rescore r204 row 90): on the wide board the raster is drawn with object-fit: cover into a canvas taller than 16:9, so the width it is drawn at is the canvas height x 16/9 (1,293px for chapter 3),
  // not the canvas width. The old sizes (880px) picked the 1280w file, which was drawn 1.01-1.02x at 1280 for chapters 3 and 4. sizes now carries the drawn width and the browser picks the 1672px file for those; nothing new is made.
  const mapRasterSizes = wideMap
    ? `${Math.ceil(Math.max(canvasSize.width, mapLayout.height * 16 / 9))}px`
    : "(max-width: 640px) calc(100vw - 24px), (max-width: 1199px) calc(100vw - 32px), min(880px, calc(100vw - 332px))";
  const mapSrcSet = mapAsset?.candidates
    .map((candidate) => `${resolvePart1RuntimeAssetUrl(candidate.src)} ${candidate.width}w`)
    .join(", ");
  // Gamer review 45: hours left on the nearest deadline, so a node can say whether this move spends them all.
  // UI polish 2026-10-03 (gamer review 44/45): the map named a deadline only in its last six hours and never said where
  // it is settled. Every running deadline is listed with its place and the hours left, and that place is marked on the map.
  const hoursText = (hours: number) => `${Math.round(hours * 10) / 10}시간`;
  const nameOf = (nodeId: string | null | undefined) => chapter.nodes.find((node) => node.node_id === nodeId)?.name ?? null;
  // r276: a deadline's scene may open only through another scene (CH05: nothing in the server hall opens the relay). The place named is the one to go to now, and the hours count the roads and the scenes on the way.
  const activeDeadlines = runningDeadlines.map((row) => {
    const { route, late, placeId, finalId } = deadlineApproach(chapter, currentNodeId, store, row);
    return { ...row, placeId, finalId, placeName: nameOf(placeId), finalName: nameOf(finalId), late, route, routeHours: route ? route.hours : null, urgent: row.hoursLeft <= DEADLINE_URGENT_HOURS };
  });
  // Warnings and holds follow a clock that can still be kept; one that no way reaches any more is said once instead.
  const nearestDeadline = activeDeadlines.find((row) => !row.late) ?? null;
  const lateDeadline = activeDeadlines.find((row) => row.late) ?? null;
  const deadline = nearestDeadline && nearestDeadline.hoursLeft <= DEADLINE_URGENT_HOURS ? nearestDeadline.deadline : null;
  const lateDeadlineText = lateDeadline ? `${deadlineShortName(lateDeadline.deadline.label)} 기한 ${deadlineClockText(lateDeadline.hoursLeft, lateDeadline)}` : null;
  // A clock can still be positive on arrival while the next leg alone consumes the remaining time.
  const missedVia = (nodeId: string, hoursOnArrival: number | null) => {
    if (!nearestDeadline || hoursOnArrival === null || hoursOnArrival <= 0) return null;
    const { route, late } = deadlineApproach(chapter, currentNodeId, store, nearestDeadline, { via: nodeId });
    if (!late) return null;
    if (!route) return `이 길로 가면 「${nearestDeadline.deadline.label}」 놓침`;
    const onward = hoursText(route.hours - (nearestDeadline.hoursLeft - hoursOnArrival));
    return route.sceneHours === 0 && !route.openerNodeId
      ? `도착 후 ${hoursText(hoursOnArrival)} 남음 · ${nearestDeadline.finalName}까지 최단 ${onward} · 이동만 해도 기한 실패`
      : `도착 후 ${hoursText(hoursOnArrival)} 남음 · 「${nearestDeadline.deadline.label}」까지 사건 포함 최단 ${onward} · 기한 실패`;
  };
  // r149 (row 43): 「교전은 이기든 지든 1시간」 was said only in the onboarding; the map says it while a fight is still ahead in this chapter.
  const combatAhead = chapter.events.some((event) => (event.combat || event.event_type === "BATTLE" || event.event_type === "boss") && !store.completedEvents.includes(event.event_id));
  // r125 review 44: after a deadline is missed, the map keeps one line saying what was late (the consequence screen is
  // passed in a tap).
  const missedDeadlines = PART1_DEADLINES.filter((entry) => entry.chapterId === currentChapterId && store.deadlineFlags?.[entry.questId] === "expired");
  const infectionNow = Number(store.stats.infection ?? store.stats.contamination ?? 0);
  const repeatActionsRemaining = Math.min(chapter.field_action_budget, Math.max(0, Math.floor(Number(fieldActionBudget) || 0)));
  const travelTarget = pendingTravel?.chapterId === chapter.chapter_id
    ? chapter.nodes.find((node) => node.node_id === pendingTravel.targetNodeId)
    : null;
  const travelEvent = pendingTravel?.chapterId === chapter.chapter_id
    ? chapter.events.find((event) => event.event_id === pendingTravel.eventId)
    : null;
  const travelTargetIsStranded = Boolean(
    travelTarget
    && travelTarget.node_id !== currentNodeId
    && reachableIds.size === 0,
  );
  // Main-quest entry/completion events are never "optional exploration" (WI-145); keep the stranded escape hatch.
  // WI-156: a stranded exit never offers to skip a boss/extraction/main-quest target (the explicit
  // re-click on the exit is the loss exit); only optional targets can be deferred there.
  const canDeferTravel = Boolean(travelTarget && travelEvent && canDeferTravelTarget(chapter, pendingTravel, travelTargetIsStranded));
  // Prefer a place not yet visited that still has something to open, then any unvisited place, then the rest.
  const nextStepRank = (node: MapNode): number => {
    const unvisited = !visitedNodes.includes(node.node_id);
    const openable = (node.event_ids ?? []).some((eventId) => !store.completedEvents.includes(eventId) && eventRunner.canOpenEvent(eventId));
    return (openable ? 2 : 0) + (unvisited ? 1 : 0);
  };
  // Where the story's move target goes next. When a goal leads, this is only the second mark on the map.
  const railStep = travelTarget ? chapter.nodes.find((node) => node.node_id === nextTravelNodeId) ?? null : null;
  const goalPlace = goalLead ? chapter.nodes.find((node) => node.node_id === goalLead.goalNodeId) ?? null : null;
  const railLeads = Boolean(travelTarget && !goalLead);
  const suggestedNode = goalLead && !goalLead.here
    ? chapter.nodes.find((node) => node.node_id === goalLead.stepNodeId) ?? null
    : travelTarget
    ? railStep
    : [...chapter.nodes]
      .filter((node) => reachableIds.has(node.node_id))
      .sort((left, right) => nextStepRank(right) - nextStepRank(left))[0] ?? null;
  const targetNeedsIntermediateStep = Boolean(travelTarget && railStep && railStep.node_id !== travelTarget.node_id);
  const targetRouteHint = travelTarget
    ? targetNeedsIntermediateStep ? `${railStep!.name} 경유 · 현재 위치에서 직접 이동 불가`
      : targetIsHere ? "이동 목표에 도착했습니다 · 「이곳 사건 열기」로 사건을 엽니다"
      : !railStep ? "현재 조건으로 목표까지 이어지는 길이 없습니다." : null
    : null;
  // Where to go when no goal and no target names a place that can be walked to.
  const openFallback = suggestedNode ?? [...chapter.nodes].filter((node) => reachableIds.has(node.node_id)).sort((left, right) => nextStepRank(right) - nextStepRank(left))[0] ?? null;
  const suggestedCost = suggestedNode ? connectionByTarget.get(suggestedNode.node_id)?.cost : undefined;
  const suggestedHoursLeft = suggestedCost && nearestDeadline ? Number((nearestDeadline.hoursLeft - suggestedCost.time).toFixed(2)) : null;
  const onwardWarning = suggestedNode ? missedVia(suggestedNode.node_id, suggestedHoursLeft) : null;
  // What the clock still has to pay for after the suggested move: roads and scenes up to the deadline's own scene.
  const suggestedRoute = suggestedNode && nearestDeadline && suggestedHoursLeft !== null && suggestedNode.node_id !== currentNodeId
    ? deadlineApproach(chapter, currentNodeId, store, nearestDeadline, { via: suggestedNode.node_id }).route ?? null : null;
  const suggestedNeed = suggestedRoute && suggestedCost ? Number(Math.max(0, suggestedRoute.hours - suggestedCost.time).toFixed(2)) : 0;
  const suggestedTight = suggestedHoursLeft !== null && suggestedHoursLeft - suggestedNeed <= 2;
  const suggestedRisk = suggestedCost ? travelCostText(suggestedCost) : null;
  const suggestedDeadlineNote = suggestedHoursLeft === null ? null
    : suggestedHoursLeft <= 0 ? `이 이동이면 ${nearestDeadline!.deadline.label} 기한 실패`
    : `도착 뒤 「${nearestDeadline!.deadline.label}」 기한까지 ${hoursText(suggestedHoursLeft)}${suggestedNeed > 0 ? ` · 거기까지 최단 ${hoursText(suggestedNeed)}` : ""}`;
  // UI polish 2026-10-03 (gamer review 47): on a held exit with no road out, 「다음 행동」 said 「밝은 구역을 선택 · 0개 경로가
  // 열려 있습니다」 — there was nothing bright to pick. Name the real choice instead.
  const atExit = Boolean(currentNode && chapter.exit_node_ids?.includes(currentNode.node_id));
  const exitNames = (chapter.exit_node_ids ?? []).map((id) => chapter.nodes.find((node) => node.node_id === id)?.name).filter(Boolean).join(" · ");
  const exitHeld = atExit && lockedKeyEvents.length > 0;
  const lockedKeyReasons = lockedKeyEvents.map((entry) => ({ ...entry, readable: lockReasonWithPlace(entry.reason, chapter.events, chapter.nodes, { nodeId: currentNode?.node_id, selfTitles: [entry.title] }) }));
  // r182 (row 50): a node card prints its lock sentence in at most three lines, so the whole sentence for every other shut key place sits in this
  // fold in the left panel (the place the player stands on already has its own rows above).
  const otherLockedKeyRows = chapter.nodes.filter((node) => node.node_id !== currentNode?.node_id).flatMap((node) => {
    const keyHere = chapter.events.some((event) => event.node_id === node.node_id && ["boss", "extraction"].includes(String(event.event_type ?? "").toLowerCase()) && !store.completedEvents.includes(event.event_id));
    const locked = keyHere ? readLockedKeyEvents(node) : [];
    if (locked.length === 0) return [];
    const selfTitles = locked.map((entry) => entry.title);
    return [{ nodeId: node.node_id, name: node.name, text: `${selfTitles.map((title) => `「${title}」`).join("·")} 잠김 · ${locked.map((entry) => lockReasonWithPlace(entry.reason, chapter.events, chapter.nodes, { nodeId: node.node_id, selfTitles })).join(" · ")}` }];
  });
  // UI polish 2026-10-03 (r124 review 42): 「이곳 사건 열기」 (was 「현재 위치 열기」) stayed pressable where nothing could open and the press did
  // nothing. This mirrors what eventRunner.enterNode does on a press of the current node — the travel target's own
  // event, a rest, the exit, or an event that can open here (a repeat search included) — and nothing else.
  const restHere = isRestEligibleNode(currentChapterId, currentNode);
  const hasLocalEvent = (currentNode?.event_ids ?? []).some((eventId) => eventRunner.canOpenEvent(eventId))
    || Boolean(targetIsHere && pendingTravel && eventRunner.canOpenEvent(pendingTravel.eventId));
  const travelExpired = Boolean(expiredTravel || (travelEvent && expiryClosed.has(travelEvent.event_id)));
  const travelBlocked = Boolean(travelTarget && (travelExpired || (!targetIsHere && !railStep)));
  const otherTaskHere = travelTarget && missedDeadlines.some((deadline) =>
    chapter.events.find((event) => event.event_id === deadline.completionEventId)?.node_id === travelTarget.node_id);
  const lateOnArrival = suggestedHoursLeft !== null && suggestedHoursLeft <= 0;
  // r296 (r295 evals A and C): eventRunner logs 「…의 사건은 열지 않았다. 현재 위치를 다시 누르면…」 wherever a move target passes a place, also where every scene is done. The map names the scene that is left, or says nothing; the bar alone says what to do next.
  const leftHere = openableHere ? eventRunner.openableEvents(chapter, currentNode).find((event) => !store.completedEvents.includes(event.event_id)) : undefined;
  const passedNote = Boolean(mapNotice?.startsWith("이동 목표(") && mapNotice.includes("열지 않았다"));
  const arrivalNote = passedNote && !travelBlocked ? leftHere ? `이곳에 열지 않은 사건 ${withSubjectParticle(`「${leftHere.title}」`)} 남아 있다.` : null
    : travelBlocked && mapNotice?.startsWith("이동 목표(")
    ? hasLocalEvent ? "이곳에 열 수 있는 사건이 있습니다." : "이곳에서 지금 열 수 있는 사건이 없습니다."
    : mapNotice?.includes("현재 위치를 다시 누르면") && !hasLocalEvent
    ? restHere ? "이곳에 열 사건은 없습니다. 은신처에서 쉴 수 있습니다." : "이곳에서 지금 열 수 있는 사건이 없습니다."
    : mapNotice;
  const currentHasAction = Boolean(currentNode && (
    targetIsHere
    || restHere
    || atExit
    || hasLocalEvent
  ));
  // r211 (B2): 부상 80% or more / 기력 0 says how to recover before the next fight, with the ways that exist now (a safehouse in this chapter, a medical item that would change a number).
  const canRest = getSafehouseRestAvailability("short", store, (id) => contentLoader.getItem(id)).allowed;
  const safehouseNode = canRest && chapter.nodes.find((entry) => isRestEligibleNode(chapter.chapter_id, entry)
    && fastestMapRouteHours(chapter.nodes, currentNodeId, entry.node_id, (requires) => checkConditions(requires, store)) !== null);
  const healItemInBag = store.inventory.some((item) => {
    const effect = getItemUseEffect(contentLoader.getItem(item.item_id));
    return item.quantity > 0 && Boolean(effect) && itemUseHelpsNow(store.stats, effect!, true);
  });
  // r270: with a safehouse that can be reached now, one line says what the rest there gives, how long it takes and what is left of the nearest deadline, and its button walks there.
  const restPath = safehouseNode ? safehouseNode.node_id === currentNodeId ? [] : findReachableMapPath(chapter.nodes, currentNodeId, safehouseNode.node_id, (requires) => checkConditions(requires, store)) : [];
  const restStepId = safehouseNode ? restPath[1] ?? safehouseNode.node_id : null;
  const restTravelHours = safehouseNode && safehouseNode.node_id !== currentNodeId ? fastestMapRouteHours(chapter.nodes, currentNodeId, safehouseNode.node_id, (requires) => checkConditions(requires, store)) ?? 0 : 0;
  const restTip = safehouseNode ? restAdvice(store.stats, new Set((["short", "medical", "overnight"] as const).filter((kind) => getSafehouseRestAvailability(kind, store, (id) => contentLoader.getItem(id)).allowed)), restTravelHours, nearestDeadline?.hoursLeft ?? null, nearestDeadline ? deadlineApproach(chapter, safehouseNode.node_id, store, nearestDeadline).route?.hours ?? 0 : 0) : null;
  const restPlaceName = safehouseNode ? safehouseNode.node_id === currentNodeId ? "이곳" : safehouseNode.name : "";
  // r276: the hours left after the rest have to cover the way that is still to go, scenes included.
  const restMisses = Boolean(restTip && nearestDeadline && safehouseNode && restTip.hoursLeftAfter !== null
    && (restTip.hoursLeftAfter <= 0 || deadlineApproach(chapter, safehouseNode.node_id, store, { ...nearestDeadline, hoursLeft: restTip.hoursLeftAfter }).late));
  const restLine = restTip
    ? `${restPlaceName}에서 ${restTip.option.label}: ${restTip.gains} · ${restTip.hours}시간${restTravelHours > 0 ? "(이동 포함)" : ""}${restTip.hoursLeftAfter === null ? "" : !restMisses ? ` · 쉬어도 기한 ${hoursText(restTip.hoursLeftAfter)} 남음` : ` · 쉬면 「${nearestDeadline!.deadline.label}」 기한 실패`}`
    : null;
  // The phone bar keeps what the cause needs, the hours and the deadline; the box above the board has the whole line.
  const restBarLine = restTip
    ? `${restPlaceName}에서 ${restTip.option.label} · ${restTip.gains.split(" · ").filter((gain) => restTip.cause.includes(gain.replace(/ [+−].*$/u, ""))).join(" · ")} · ${restTip.hours}시간${restTip.hoursLeftAfter === null ? "" : !restMisses ? ` · 기한 ${hoursText(restTip.hoursLeftAfter)} 남음` : ` · 쉬면 「${nearestDeadline!.deadline.label}」 기한 실패`}`
    : null;
  const goRest = () => {
    if (!safehouseNode || !restStepId) return;
    if (safehouseNode.node_id === currentNodeId) { playChoiceSelect(); store.setScreen("SAFEHOUSE"); return; }
    // The place card carries the move's own warnings and its second press, so the button presses that card.
    const step = chapter.nodes.find((entry) => entry.node_id === restStepId);
    if (step) { focusMapNode(restStepId); pressNode(step); }
  };
  // r285: at 80% or more with no rest to walk to, the next action is the medicine in the bag. Once per place, so a player who keeps it is not held here.
  const bagStat = Number(store.stats.injury ?? 0) >= 80 ? "injury" : infectionNow >= 80 ? "infection" : null;
  const bagKey = `${chapter.chapter_id}:${currentNodeId}:${store.completedEvents.length}`;
  const bagItem = !bagStat || (restTip && !restMisses) || bagShownAt === bagKey ? null : store.inventory.map((item) => {
    const data = contentLoader.getItem(item.item_id);
    const effect = item.quantity > 0 ? getItemUseEffect(data) : null;
    return { name: data?.name_ko ?? item.item_id, label: (effect?.label ?? "").replace(/-(?=\d)/gu, "−"), delta: Number(effect?.statDeltas[bagStat] ?? 0) };
  }).filter((item) => item.delta < 0).sort((left, right) => left.delta - right.delta)[0] ?? null;
  const bagCause = bagStat === "injury" ? `부상 ${Math.round(Number(store.stats.injury))}%` : `감염 위험 ${Math.round(infectionNow)}%`;
  const recoveryWarning = restTip ? null : recoveryWarningText(store.stats, [
    safehouseNode ? `${restPlaceName}의 휴식` : "",
    healItemInBag ? "보관함의 의료품" : "",
  ].filter(Boolean));
  const infectionItems = infectionNow < INFECTION_NOTE_AT ? [] : store.inventory.filter((item) => {
    const effect = item.quantity > 0 ? getItemUseEffect(contentLoader.getItem(item.item_id)) : null;
    return Boolean(effect && Number(effect.statDeltas.infection ?? 0) < 0 && itemUseHelpsNow(store.stats, effect, true));
  }).map((item) => contentLoader.getItem(item.item_id)?.name_ko ?? item.item_id);
  const infectionRest = safehouseNode ? REST_OPTIONS.filter((option) => option.infection > 0 && getSafehouseRestAvailability(option.kind, store, (id) => contentLoader.getItem(id)).allowed).sort((left, right) => right.infection - left.infection)[0] : undefined;
  const infectionWays = [infectionRest ? `${restPlaceName}에서 ${infectionRest.label} −${infectionRest.infection}` : "", infectionItems.length ? `보관함의 ${infectionItems.slice(0, 2).join("·")}` : ""].filter(Boolean);
  const infectionNote = infectionNow >= INFECTION_NOTE_AT && !(restTip && restTip.cause.includes("감염"))
    ? `감염 위험 ${Math.round(infectionNow)}% · ${infectionWays.length ? `낮추려면 ${infectionWays.join(", ")}` : "지금은 낮출 곳도 물자도 없음, 오염이 적은 길로"}` : null;
  // r211 (B3): 누적 부담 near or past the value an ending asks for. The threshold is read from the chapter 5 ending table (no ending name: unseen titles stay hidden), and the ending conditions themselves are untouched.
  const strainThreshold = strainThresholdFromEndingTable(contentLoader.getChapter("CH05")?.ending_matrix);
  const strainNow = Math.round(Number(store.stats["route.strain"] ?? 0));
  const strainLine = !goalId && strainThreshold !== null && strainNow >= strainThreshold - 3
    ? `누적 부담 ${strainNow} / ${strainThreshold}${strainNow >= strainThreshold ? " · 이 수치를 보는 결말의 조건 하나 충족" : ` · 기준까지 ${strainThreshold - strainNow} · 이 수치를 보는 결말이 있음`}`
    : null;
  // r214 (N6): the phone's fixed 「다음 행동」 bar carries the two lines below (the header copies scrolled off screen when the map opened on the current place). One word for the recovery, the same number for the strain.
  const barRecoveryLine = restTip || bagItem ? null : recoveryWarning ? `회복 먼저 · ${recoveryWarning.split(" — ")[0]}` : null;
  const barStrainLine = strainLine && strainThreshold !== null ? `누적 부담 ${strainNow} / ${strainThreshold}${strainNow >= strainThreshold ? " · 결말 조건 하나 충족" : ` · 기준까지 ${strainThreshold - strainNow}`}` : null;
  const barAlertCount = (barRecoveryLine ? 1 : 0) + (barStrainLine ? 1 : 0);
  // r219 (rubric 2/15): at 320 the bar is two lines (the action, then one alert line), so the two alert lines read as one there; the wider bars keep both.
  const barAlertMergedLine = barRecoveryLine && strainThreshold !== null && strainLine ? `${barRecoveryLine} · 누적 부담 ${strainNow}/${strainThreshold}` : null;
  // r219 (rubric 2/15): the game's own next move may close required goals that can only be finished from here; that is said in the bar's first line, before the move itself.
  const leaveClosedCount = goalLead ? 0 : travelTarget ? travelLoss : suggestedNode && suggestedNode.node_id !== currentNodeId
    ? closedByMove(suggestedNode.node_id) : 0;
  const checkHere = requiredHere || (leaveClosedCount > 0 && openableHere);
  /** r297: the scene of this place that moves the aimed path. The button opens that one, not the place's first. */
  const routeEventId = leadIsRoute && routeLead?.here ? routeLead.eventId : null;
  const safehouseEventId = deadlineLead?.here ? deadlineLead.firstEventId : routeEventId ?? requiredEventId;
  const safehouseEvent = safehouseEventId && requiredHere && restHere
    ? chapter.events.find((event) => event.event_id === safehouseEventId)?.title : null;
  // Some chapters reopen the entry only after extraction. Separate losing a road now
  // from permanently losing an objective (the latter alone requires a second tap).
  const requiredPlaces = requiredObjectivePlaces(chapter, store, currentNodeId);
  const canReachNow = (from: string, to: string) =>
    findReachableMapPath(chapter.nodes, from, to, (requires) => checkConditions(requires, store)).length > 0;
  const goalNodes = chapter.nodes.filter((node) => requiredPlaces.places.includes(node.name));
  const cutOffBy = (from: string) => goalNodes.find((goal) =>
    reachableIds.has(goal.node_id) && !canReachNow(from, goal.node_id));
  // A blocked or expired story target does not hold the player back while a goal leads.
  const leadBlocked = travelBlocked && !goalLead;
  const fork = suggestedNode && !checkHere && !leaveClosedCount && !leadBlocked && !lateOnArrival && !onwardWarning
    ? cutOffBy(suggestedNode.node_id) : null;
  const detour = fork && (!railLeads || !travelTarget || canReachNow(fork.node_id, travelTarget.node_id))
    && !closedByMove(fork.node_id) ? fork : null;
  const holdMove = checkHere || leaveClosedCount > 0 || leadBlocked || lateOnArrival || Boolean(onwardWarning) || Boolean(detour);
  const targetLabel = travelExpired ? "기한 만료" : travelBlocked ? "길 끊김"
    : railLeads && lateOnArrival ? "이동 시 기한 실패" : (railLeads && holdMove) || travelLoss > 0 ? "이동 보류" : otherTaskHere ? "별도 사건" : "이동 목표";
  const alternative = leaveClosedCount > 0 && !checkHere ? chapter.nodes.find((node) =>
    reachableIds.has(node.node_id) && node !== suggestedNode && node !== currentNode
    && (!travelTarget || findReachableMapPath(chapter.nodes, node.node_id, travelTarget.node_id, (requires) => checkConditions(requires, store)).length > 0)
    && !closedByMove(node.node_id)) : null;
  const deadlineFirst = onwardWarning && nearestDeadline?.route && !checkHere && !leaveClosedCount
    ? chapter.nodes.find((node) => node.node_id === nearestDeadline.route!.stepNodeId && node.node_id !== currentNodeId && reachableIds.has(node.node_id)
      && !closedByMove(node.node_id)) : null;
  // r267: one gold mark, always the place 「다음 행동」 names. The story's move target gets a second, dashed mark when it is somewhere else.
  const highlightNode = targetOpensHere || checkHere ? currentNode ?? null
    : holdMove ? alternative ?? deadlineFirst ?? detour ?? null
    : goalLead || travelTarget ? suggestedNode : null;
  const highlightIsGoal = Boolean(highlightNode && highlightNode.node_id === (goalLead ?? goalStep)?.goalNodeId) || (checkHere && highlightNode === currentNode);
  // A place that only opens the way to a required goal (CH03 발전실 before the roof) is not in the 「필수 목표 N개 남음」 list, so it is named as preparation.
  const goalWord = deadlineLead ? "기한 우선"
    : leadIsRoute ? routeStep?.unlocks && routeLead?.finalNodeId === routeLead?.stepNodeId ? "노리는 길 준비" : "노리는 길"
    : leadIsExit ? "나가는 곳"
    : goalPlace && !requiredPlaces.places.includes(goalPlace.name) ? "필수 목표 준비" : "필수 목표";
  // r269 (Fable check S5): 「이동 목표로 돌아올 길 없음」 stood on the same gold card as 「필수 목표 준비」 while the move target was not a required goal (CH03). When the target is neither
  // a place of an unfinished required goal, the goal the highlight follows, nor an exit of the chapter, the warning says that it is not required.
  const travelTargetWord = travelTarget && !requiredPlaces.places.includes(travelTarget.name) && goalStep?.goalNodeId !== travelTarget.node_id && !chapter.exit_node_ids?.includes(travelTarget.node_id)
    ? "이동 목표(필수 아님)" : "이동 목표";
  const highlightLabel = !highlightNode ? null
    : highlightIsGoal ? leadIsRoute && routeLead?.finalNodeId !== routeLead?.stepNodeId ? "노리는 길 방향" : goalWord
    : highlightNode === deadlineFirst ? "기한 우선"
    : goalPlace && highlightNode === suggestedNode ? "먼저 갈 곳"
    : highlightNode === travelTarget ? targetLabel
    : highlightNode === railStep && !holdMove ? `${targetLabel} 방향` : "먼저 갈 곳";
  // r219 (rubric 10): the four ending route axes as they stand (the ending table reads these values; the route scores are not read by it — see the 용어 풀이).
  const routeAxes = [["진실 경로", "route.truth"], ["통제 경로", "route.control"], ["구조 경로", "route.compassion"], ["거래 경로", "route.underworld"]] as const;
    // r275: only the routes that are settled are named, and the rest as one count.
  const settledRoutes = routeAxes.filter(([, key]) => typeof store.stats[key] === "string" && String(store.stats[key]) !== "");
  const routeAxesAnySet = settledRoutes.length > 0;
  const routesOpen = settledRoutes.length === 0 ? "네 경로 모두 아직 고른 적 없음" : settledRoutes.length < routeAxes.length ? `나머지 ${routeAxes.length - settledRoutes.length}개는 아직 고른 적 없음` : null;
  const routeAxesText = [...settledRoutes.map(([label, key]) => `${label} 「${routeValueLabel(store.stats[key])}」`), routesOpen].filter(Boolean).join(" · ");
  // r224 (USER-20261201-P1-R224-APP-SCREENS-STABILITY, rubric 10): the map opens scrolled to the player's node, so the axes line above the board was off the first screen on arrival (5 of 5 in the r223 grading).
  // The bar at the bottom (shown whenever the summary is out of view) carries the same four values in one short line: the axis name is dropped where the value already says it (「진실」, 「통제 유지」).
  const routeAxesShort = settledRoutes.length === 0 ? "아직 고른 적 없음" : settledRoutes.map(([label, key]) => {
    const axis = label.replace(/ 경로$/u, "");
    const value = routeValueLabel(store.stats[key]);
    return value.includes(axis) ? value : `${axis} ${value}`;
  }).join(" · ");
  // r270: 「노리는 길」 replaces this line once a path is picked; the four values stay inside its fold.
  const showRouteAxes = !goalId && (routeAxesAnySet || chapter.chapter_id !== "CH01");
  const visibleNodeIds = new Set(shownNodes.map((node) => node.node_id));
  // r279: while a deadline leads 「다음 행동」 somewhere else, the path row names no other place. A played run read both, followed the path row to 아크-P 서버홀 and lost the relay deadline it could still make.
  const deadlineComesFirst = Boolean(deadlineLead || deadlineFirst) && !routeSamePlace;
  const goalBarLine = goalId ? goalBarText(contentLoader.getChapter("CH05")?.ending_matrix, goalId, { stats: store.stats, flags: store.flags, inventory: store.inventory }, goalPlaceOf(store), deadlineComesFirst ? new Set<string>() : visibleNodeIds) : null;
  // r230 (rubric 10): which of the four axes the choice just made moved, read from the same receipt as the 「방금 선택」 band (before → after of the route values; nothing is guessed). No receipt: no line.
  const lastChoiceReceipt = buildLastChoiceSelectorModel(chapter, store, 7, contentLoader).receipt;
  const lastAxisMoves = lastChoiceReceipt
    ? lastChoiceReceipt.axisMutations.filter((mutation) => routeAxes.some(([, key]) => key === mutation.key) && mutation.before !== mutation.after && typeof mutation.after === "string")
    : [];
  const lastAxisText = lastChoiceReceipt
    ? lastAxisMoves.length > 0
      ? `방금: ${routeShiftText(lastAxisMoves)}`
      : null
    : null;
  // r244 (USER-20261206-P1-R244-FIRST-NOTE, r243 report ⑥-2): with the head folded the route line is not on the first screen (the bar under the window carries it only once the page has scrolled). When the choice just made moved a route
  // value, the folded row says so on a line of its own under the next action (same axis and value names as the route line; nothing when no value moved).
  const lastAxisFoldText = lastAxisMoves.length > 0
    ? routeShiftText(lastAxisMoves)
    : null;
  // r231: the one-sentence meaning of the axes that just moved (the facts are the 용어 풀이 「경로」: the ending table reads route values, a later choice overwrites them). Only at the first move in this browser.
  const lastAxisWhat = lastAxisMoves.length > 0 && !axisExplainedBefore
    ? `${lastAxisMoves.map((mutation) => String(routeAxes.find(([, key]) => key === mutation.key)?.[0] ?? "").replace(/ 경로$/u, "")).join("·")} 경로가 기울면 결말이 달라질 수 있습니다. 뒤에 고른 카드가 다시 바꿀 수 있습니다. ${AXIS_VS_STAT_FIRST_MOVE_TAIL}`
    : null;
  // r245 (USER-20261206-P1-R245-LARGE-TEXT-TERMS, rubric 10): the first time a route move changes how near an ending is, the line names the endings it brought closer or pushed away (EndingCompass.routeMoveEndingLine: the compass's own names,
  // no condition text). Once per browser, with a flag of its own: a first move that no ending reads (거래 경로 강행→대피 통로: only 「위조」 is a condition) draws no line and does not use the turn up. Afterwards the chapter result's
  // 「결말 조건 보기」 is where it is read. In the bar it takes the place of the first-move sentence's 「…결말 조건과 별개입니다」 tail (that tail stays in the route line under the head), so the bar is no taller than in r244 when both fall on one arrival.
  // r270: with a path aimed at, the 「노리는 길」 row says what the record gained or lacks, so this list of endings is left out.
  const lastAxisEnding = lastAxisMoves.length > 0 && !axisEndingShownBefore && !goalId
    ? routeMoveEndingLine(contentLoader.getChapter("CH05")?.ending_matrix, lastAxisMoves, store.stats as Record<string, unknown>, store.flags, store.inventory, narrowHead ? ROUTE_MOVE_ENDING_NAMES_PHONE : undefined)
    : null;
  // r247 (USER-20261206-P1-R247-SHORTCUT-BOSS, r246 report ⑥-4): on an arrival that carries the ending line the bar wrote the first-move sentence (「… 경로는 결말 조건이 읽는 값이며, 뒤의 선택이 덮어씁니다.」) and the ending line
  // together: 132-148px of a 640px window at 320. The bar now carries the ending line alone on such an arrival, after the 「방금: …」 part and without the four route values (the folded head row and the route line behind 「펼치기」
  // keep the values, and the route line keeps the first-move sentence); an arrival without an ending line is as before.
  // In the bar the ending line runs on after the 「방금: …」 part (「방금: 진실 경로 (진실→침묵) · 가까워진 결말: …」, the words 「이 변화로」 are the 「방금」 it follows), so a short pair of names shares a line with it.
  const lastAxisWhatBar = lastAxisEnding ? (lastAxisText ? ` · ${lastAxisEnding.replace(/^이 변화로 /u, "")}.` : `${lastAxisEnding}.`) : lastAxisWhat;
  // r248 (USER-20261206-P1-R248-BOSS-STAMP, r247 grading row 25): at 320 an arrival with the first-move sentence and no ending line had a bar of about 145px (the four route values and the 「방금」 part on two lines, the sentence on
  // three). On that arrival the bar's paragraph is the 「방금: …」 part with the words every later arrival ends it with (「· 결말이 읽는 값」), and a 44px 「펼치기 ▾」 button beside it draws the paragraph as it was (values, 「방금」 part,
  // sentence); 「접기 ▴」 folds it again. Both texts are in the page and map-polish.css shows one of them: the fold is for 340px and below, wider phones keep the whole paragraph and no button.
  // (an ending-line arrival that comes after the first-move sentence was shown: the 「방금: …」 part ends 「· 결말이 읽는 값」 and the bar was three lines, 109px at 320. The ending line that follows says what the value does, so the bar leaves that tail out there.)
  const barAxesFold = Boolean(lastAxisWhat) && !lastAxisEnding && Boolean(lastAxisText);
  // r254: independent evaluators followed 「이동 목표」 and left chapter 1 with 0/3; the map now always says which places fill the unfinished required goals.
  const blockedPlaces = currentNodeId ? goalNodes.filter((node) => !canReachNow(currentNodeId, node.node_id)) : [];
  const noGoalsLeft = requiredPlaces.unfinished > 0 && requiredPlaces.closed === requiredPlaces.unfinished;
  // Said only when following the move target would lead somewhere else than the goal's next step.
  const goalAndTargetDiffer = Boolean(goalLead && travelTarget && goalLead.goalNodeId !== travelTarget.node_id && suggestedNode !== travelTarget);
  const requiredPlacesLine = noGoalsLeft ? `남은 필수 목표 ${requiredPlaces.closed}개는 이곳에서 더 이상 달성할 수 없습니다.`
    : requiredPlaces.places.length > 0
    ? `필수 목표 ${requiredPlaces.unfinished - requiredPlaces.closed}개 남음${requiredPlaces.closed ? ` · ${requiredPlaces.closed}개 놓침` : ""} · ${requiredPlaces.groups.join(" · ")}${blockedPlaces.length ? ` (현재 길 없음 · ${blockedPlaces.map((node) => node.name).join(" · ")})` : goalAndTargetDiffer && !requiredPlaces.places.includes(travelTarget!.name) ? ` / 이동 목표는 ${travelTarget!.name}(필수 아님)` : ""}`
    : null;
  // r285: the button names the next place, so the folded head only counts. r296 (r295 evals A and C): with two or more left it lists them again, and the row leaves the count to this line.
  const manyPlaces = requiredPlaces.places.length > 1;
  const requiredPlacesShort = !noGoalsLeft && blockedPlaces.length === 0 && requiredPlaces.places.length > 0 ? `필수 목표 ${requiredPlaces.unfinished - requiredPlaces.closed}개 남음${requiredPlaces.closed ? ` · ${requiredPlaces.closed}개 놓침` : ""}` : null;
  // r275: with the head folded the goal is said once, in the 「다음 행동」 row. The line under it stays when it carries something the row does not (a goal lost, no road to it).
  const goalInRow = headFolded && Boolean(goalLead && goalPlace && suggestedNode) && goalWord === "필수 목표" && !noGoalsLeft && !manyPlaces && requiredPlaces.closed === 0 && blockedPlaces.length === 0;
  // r260: a press on the current place opens eventRunner's first scene there. When that is a finished search, the press spends an extra search whichever card is picked (walking in does not open it).
  const firstHere = eventRunner.openableEvents(chapter, currentNode)[0];
  const searchHere = !targetIsHere && !restHere && Boolean(firstHere && store.completedEvents.includes(firstHere.event_id));
  const offGoalMove = Boolean(railLeads && travelTarget && suggestedNode && requiredPlaces.places.length > 0
    && !requiredPlaces.places.includes(travelTarget.name) && !requiredPlaces.places.includes(suggestedNode.name));
  // r284: a settled chapter opened again (to rest before the next one) has one thing left: its settlement.
  const backToResult = canReturnToResult && !safehouseEvent && !deadlineLead && requiredPlaces.unfinished === requiredPlaces.closed;
  const nextActionTitle = backToResult ? "정산으로 돌아가기" : safehouseEvent ? `${deadlineLead?.here ? "기한 우선" : routeEventId ? goalWord : "필수 목표"} · ${safehouseEvent}`
    : routeEventId ? `${goalWord} · 이곳 사건 열기`
    : checkHere ? deadlineLead?.here ? "기한 우선 · 이곳 사건" : "먼저 이곳 사건 열기"
    : railLeads && travelExpired ? "기한 만료 · 다른 길 확인"
    : alternative ? `다른 길 · ${alternative.name}`
    : leaveClosedCount > 0 ? `이동 전 주의 · 필수 목표 ${leaveClosedCount}개 포기`
    : lateOnArrival && suggestedNode ? `이동 시 기한 실패 · ${suggestedNode.name}`
    : deadlineFirst ? `기한 우선 · ${deadlineFirst.name}`
    : onwardWarning && suggestedNode ? `경유 시 기한 실패 · ${suggestedNode.name}`
    : detour ? `갈림길 · ${detour.name} 확인`
    : leadIsRoute && goalPlace && routeLead!.finalNodeId !== goalPlace.node_id ? `${goalWord} · ${visibleNodeIds.has(routeLead!.finalNodeId) ? `${nameOf(routeLead!.finalNodeId)} (${goalPlace.name} 경유)` : `${goalPlace.name} 경유`}`
    : goalLead && suggestedNode && goalPlace ? `${goalWord} · ${goalPlace.name}${suggestedNode === goalPlace ? "" : ` (${suggestedNode.name} 경유)`}${routeSamePlace && !leadIsRoute ? " · 노리는 길도 이곳" : ""}`
    : travelBlocked && openableHere ? "이곳 사건 열기"
    : travelBlocked && !atExit && noGoalsLeft && reachableIds.size === 1 && chapter.exit_node_ids?.some((id) => reachableIds.has(id)) ? "출구만 남음 · 손실 주의"
    : travelBlocked && !atExit ? (openFallback ? `${openFallback.name} 이동 가능` : "열린 길 없음")
    : otherTaskHere && travelEvent && !travelBlocked ? `별도 사건 · ${travelEvent.title}`
    : travelTarget && !travelBlocked
    ? suggestedNode ? `다음 이동 · ${suggestedNode.name}` : targetIsHere ? `도착 · ${travelTarget.name}` : "목표까지 가는 길을 확인하세요"
    : openableHere ? "이곳에 남은 사건 열기"
    : exitHeld && reachableIds.size === 0 ? "탈출 보류 · 손실을 안고 탈출할지 정하세요"
    : exitHeld && lockedKeyAllClosed ? "탈출 보류 · 사건이 닫혀 손실을 안고 탈출"
    : exitHeld ? "탈출 보류 · 돌아가 조건을 채우거나 손실을 안고 탈출"
    : atExit ? "탈출 준비 완료"
    : suggestedNode ? `${suggestedNode.name} 이동 가능` : "밝은 구역을 선택";
  const routeDetail = routeStep?.unlocks ? "여기서 고르는 카드에 따라 노리는 길의 사건이 열립니다." : "이곳 사건에 노리는 길의 조건을 채우는 카드가 있습니다.";
  const rowTitle = goalInRow && nextActionTitle.startsWith("필수 목표 · ") ? nextActionTitle.replace("필수 목표 · ", `필수 목표 ${requiredPlaces.unfinished}개 남음 · 먼저 `) : nextActionTitle;
  const nextActionDetail = backToResult ? "이 장에서 더 할 일이 없으면 정산에서 다음 구역으로 갑니다." : safehouseEvent ? deadlineLead?.here ? `${deadlineLead.why}.` : routeEventId ? routeDetail : "이곳에서 필수 목표와 관련된 사건입니다."
    : railLeads && travelExpired ? "이동 목표였던 사건의 기한이 지났습니다."
    : leaveClosedCount > 0 && suggestedNode
    ? `지금 ${suggestedNode.name} 방향으로 가면 필수 목표 ${leaveClosedCount}개를 놓칩니다.`
    : checkHere && deadlineLead?.why ? `${deadlineLead.why}.`
    : routeEventId ? routeDetail
    : checkHere ? "이곳에서 필수 목표와 관련된 사건을 열 수 있습니다."
    : lateOnArrival ? suggestedDeadlineNote
    : onwardWarning && suggestedNode ? `${suggestedNode.name} 경유 시 ${onwardWarning}`
    : detour && suggestedNode ? `${suggestedNode.name} 방면으로 가면 지금 열린 길로는 ${detour.name}에 갈 수 없습니다.`
    : leadIsExit ? `필수 목표를 마쳤습니다.${openableHere ? " 이곳에 열지 않은 사건은 남아 있습니다." : ""}`
    : goalLead && suggestedRisk ? `${suggestedRisk}${openableHere ? " · 이곳에 열지 않은 사건도 남아 있습니다" : ""}`
    : travelBlocked && !atExit ? targetRouteHint
    : targetIsHere ? targetRouteHint
    : exitHeld && !openableHere && (!travelTarget || travelBlocked)
      ? `남은 핵심 사건 · ${lockedKeyReasons.map((entry) => `${entry.title} — ${entry.readable}`).join(" · ")}${reachableIds.size === 0 ? " · 이곳에서 이어지는 길이 없습니다" : ""}`
    : suggestedRisk ? suggestedRisk :(reachableIds.size === 0 ? "이곳에서 이어지는 길이 없습니다." : `길이 ${reachableIds.size}개 열려 있습니다.`);

  /** r281: what a move costs for good, in one place: the card, the 「다음 행동」 button and the rest button all ask it. */
  const moveCheck = (node: MapNode) => {
    const isCurrent = node.node_id === currentNodeId;
    const isReachable = reachableIds.has(node.node_id);
    const moveCost = connectionByTarget.get(node.node_id)?.cost;
    const hoursLeftAfterMove = moveCost && nearestDeadline ? Number((nearestDeadline.hoursLeft - moveCost.time).toFixed(2)) : null;
    const onwardMiss = isReachable ? missedVia(node.node_id, hoursLeftAfterMove) : null;
    const deadlineWarning = hoursLeftAfterMove === null ? null
      : onwardMiss ? { kind: "over", text: onwardMiss }
      // A deadline expires when the clock reaches it (survival.ts), so arriving with 0 hours left is already a miss.
      : hoursLeftAfterMove <= 0 ? { kind: "over", text: `${nearestDeadline!.deadline.label} · ${hoursLeftAfterMove === 0 ? "도착 즉시 기한 실패" : "이동 중 기한 실패"}` }
      : hoursLeftAfterMove <= 2 ? { kind: "tight", text: `도착 뒤 기한까지 ${hoursText(hoursLeftAfterMove)}` }
      // UI polish 2026-10-03 (gamer review 44): the warning used to appear only inside the last two hours.
      : hoursLeftAfterMove <= 8 ? { kind: "soon", text: `도착 뒤 기한까지 ${hoursText(hoursLeftAfterMove)}` }
      : null;
    const keyHere = chapter.events.some((event) => event.node_id === node.node_id
      && ["boss", "extraction"].includes(String(event.event_type ?? "").toLowerCase()) && !store.completedEvents.includes(event.event_id));
    const lockedKeyHere = keyHere ? readLockedKeyEvents(node) : [];
    // r207 (closeout C2): the warning said only that the move target could not be reached again. It now says what that costs, when the engine is certain of it.
    // A locked exit can strand the player even after all of its objectives were already lost.
    const lockedDeadEnd = isReachable && !isCurrent && Boolean(chapter.exit_node_ids?.includes(node.node_id))
      && lockedKeyHere.length > 0 && !(node.connections ?? []).some((edge) => checkConditions(edge.requires, store));
    // A boss can still be open after all required objectives are settled or lost.
    const missedBoss = lockedDeadEnd ? chapter.events.find((event) =>
      event.event_id === chapter.boss_event_id && event.node_id !== node.node_id && reachableIds.has(event.node_id)
      && !store.completedEvents.includes(event.event_id) && eventRunner.canOpenEvent(event.event_id)) : undefined;
    const closedObjectives = node === suggestedNode ? leaveClosedCount
      : isReachable && !isCurrent ? closedByMove(node.node_id) : 0;
    const leavesObjectives = closedObjectives > 0;
    const closedRequests = isReachable && !isCurrent ? requestsClosedBy(node.node_id) : [];
    const requestLoss = closedRequests.length ? `가면 의뢰 「${closedRequests[0]}」${closedRequests.length > 1 ? ` 외 ${closedRequests.length - 1}건` : ""} 닫힘` : null;
    const strandsTextFull = missedBoss ? `돌아올 길 없음 · 보스 「${missedBoss.title}」${leavesObjectives ? ` 및 필수 목표 ${closedObjectives}개` : ""} 놓침.`
      : lockedDeadEnd ? `핵심 사건이 잠겼고 지금은 돌아올 길이 없습니다.${closedObjectives > 0 ? ` 필수 목표 ${closedObjectives}개를 놓칩니다.` : ""}` : closedObjectives > 0 ? `이 길로 가면 필수 목표 ${closedObjectives}개를 끝낼 곳으로 돌아올 수 없음` : `이 길로 가면 ${travelTargetWord}로 돌아올 수 없음`;
    const moveInfectionWarning = isReachable ? travelInfectionWarning(moveCost, infectionNow) : null;
    const fatalMove = Boolean(moveCost && isReachable && !isCurrent && moveCost.contamination > 0
      && infectionNow + Math.ceil(moveCost.contamination * 0.25) >= 100);
    // An onward-route estimate is advisory. Confirm only when this move spends the remaining time.
    const expiresOnMove = isReachable && !isCurrent && hoursLeftAfterMove !== null && hoursLeftAfterMove <= 0;
    const needsConfirmation = leavesObjectives || fatalMove || Boolean(missedBoss) || expiresOnMove;
    const deadlineOnly = expiresOnMove && !fatalMove && !leavesObjectives && !missedBoss;
    const moveWarning = fatalMove ? moveInfectionWarning : deadlineOnly ? deadlineWarning?.text : strandsTextFull;
    return { moveCost, hoursLeftAfterMove, deadlineWarning, lockedKeyHere, lockedDeadEnd, missedBoss, closedObjectives, leavesObjectives, closedRequests, requestLoss, strandsTextFull, moveInfectionWarning, fatalMove, needsConfirmation, deadlineOnly, moveWarning };
  };
  const pressNode = (node: MapNode) => {
    const { needsConfirmation } = moveCheck(node);
    const confirming = confirmMoveTo === node.node_id && needsConfirmation;
    setAskNext(null);
    if (!confirming && needsConfirmation) {
      setConfirmMoveTo(node.node_id);
      setMapNotice(null);
      return;
    }
    if (confirming && !revealMoveWarning(moveWarningRef.current)) return;
    selectMapNode(node);
  };

  /** r281 (r280 eval C 2): the bar at the bottom only scrolled the page, so a first player pressed it 14 times and nothing happened. The button now does what its line names, through the same handlers as the place card, 「이곳 사건 열기」 and the safehouse row. */
  type NextStep = { kind: "rest" } | { kind: "bag" } | { kind: "result" } | { kind: "scene"; eventId: string } | { kind: "open" } | { kind: "move"; node: MapNode };
  const moveStep = (node: MapNode | null | undefined): NextStep | null => (node && node.node_id !== currentNodeId && reachableIds.has(node.node_id) ? { kind: "move", node } : null);
  const nextStep: NextStep | null = restTip && !restMisses ? { kind: "rest" }
    : backToResult ? { kind: "result" }
    : bagItem ? { kind: "bag" }
    : safehouseEvent && safehouseEventId ? { kind: "scene", eventId: safehouseEventId }
    : routeEventId ? { kind: "scene", eventId: routeEventId }
    : checkHere || targetOpensHere ? { kind: "open" }
    : moveStep(alternative ?? deadlineFirst ?? detour)
      ?? (goalLead || (travelTarget && !travelBlocked) ? moveStep(suggestedNode) : null)
      ?? (openableHere || (atExit && currentHasAction) ? { kind: "open" } : null)
      ?? moveStep(suggestedNode ?? openFallback)
      ?? (currentHasAction ? { kind: "open" } : null);
  const nextMoveNode = nextStep?.kind === "move" ? nextStep.node : null;
  const nextCheck = nextMoveNode ? moveCheck(nextMoveNode) : null;
  // The card says a lost request without asking; the button is pressed without seeing the card, so it asks for that too.
  const nextAskText = nextCheck ? nextCheck.needsConfirmation ? nextCheck.moveWarning ?? null : nextCheck.requestLoss : null;
  const askingNext = Boolean(nextMoveNode && nextAskText && askNext === nextMoveNode.node_id);
  const exitOpen = Boolean(currentNode && atExit && lockedKeyEvents.length > 0 && !openableHere);
  const nextVerb = !nextStep ? "" : askingNext ? "그래도 이동"
    : nextStep.kind === "rest" ? (restPlaceName === "이곳" ? "쉬기" : "쉬러 가기")
    : nextStep.kind === "bag" ? "보관함 열기"
    : nextStep.kind === "result" ? "정산 보기"
    : nextStep.kind === "move" ? `이동${nextCheck?.moveCost ? ` ${nextCheck.moveCost.time}시간` : ""}`
    : nextStep.kind === "open" && exitOpen ? "손실을 안고 탈출" : nextStep.kind === "open" && atExit && !openableHere ? "탈출" : nextStep.kind === "open" && restHere && !hasLocalEvent ? "은신처 열기" : "사건 열기";
  const nextIsRecovery = nextStep?.kind === "rest" || nextStep?.kind === "bag";
  const nextTitle = nextStep?.kind === "rest" ? `회복 먼저 · ${restTip!.cause}` : nextStep?.kind === "bag" ? `회복 먼저 · ${bagCause}` : nextActionTitle;
  /** r298: why the scene on this place goes first, said on the row and the bar as well (only the opened head had it). */
  const deadlineWhy = deadlineLead?.why && (nextStep?.kind === "open" || nextStep?.kind === "scene") ? deadlineLead.why : null;
  const bagLine = bagItem ? `보관함의 ${bagItem.name} · ${bagItem.label}` : null;
  const pressNext = () => {
    if (!nextStep) return;
    if (nextStep.kind === "rest") { goRest(); return; }
    if (nextStep.kind === "bag") { setBagShownAt(bagKey); if (!store.isInventoryOpen) store.toggleInventory(); return; }
    if (nextStep.kind === "result") { playChoiceSelect(); store.setScreen("RESULT"); return; }
    if (nextStep.kind === "open") { if (currentNode) selectMapNode(currentNode); return; }
    if (nextStep.kind === "scene") {
      if (nodeMoveInFlightRef.current || !eventRunner.canOpenEvent(nextStep.eventId)) return;
      playChoiceSelect();
      const latest = useGameStore.getState();
      // Same as the safehouse row: opening the travel target's own scene uses the target up.
      if (latest.pendingTravel?.chapterId === chapter.chapter_id && latest.pendingTravel.eventId === nextStep.eventId) {
        latest.setPendingTravel(null);
        latest.appendSurvivalLog(`이동 목표 진행: ${currentNode?.name ?? currentNodeId}`);
      }
      eventRunner.triggerEvent(nextStep.eventId);
      return;
    }
    if (nextAskText && !askingNext) { setAskNext(nextStep.node.node_id); setConfirmMoveTo(null); return; }
    setAskNext(null);
    selectMapNode(nextStep.node);
  };
  const nextProps = { type: "button" as const, "data-map-do-next": nextStep?.kind ?? "none", "data-map-do-next-node": nextMoveNode?.node_id, "data-map-confirm-move": askingNext ? nextMoveNode!.node_id : undefined, onClick: pressNext };
  const cancelNext = askingNext ? <button type="button" className="secondary-action map-do-next-cancel" onClick={() => setAskNext(null)}>그만두기</button> : null;
  const askLine = askingNext ? <span className="map-do-next__ask" role="status">{nextAskText}</span> : null;

  const focusMapNode = (nodeId: string) => {
    const button = Array.from(canvasRef.current?.querySelectorAll<HTMLButtonElement>("[data-map-node-id]") ?? []).find((element) => element.dataset.mapNodeId === nodeId);
    button?.scrollIntoView({ block: "center", inline: "nearest" });
    if (button && !button.disabled) button.focus({ preventScroll: true });
  };

  const selectMapNode = (node: MapNode) => {
    // A second click inside the 180 ms signal cut used to run enterNode twice (double on-enter costs, or an exit
    // reclick that closed the chapter past the one-time warning).
    if (nodeMoveInFlightRef.current) return;
    setConfirmMoveTo(null);
    setAskNext(null);
    nodeMoveInFlightRef.current = true;
    const startedAt = performance.now();
    const nodeType = getNodeType(node.node_id);
    playChoiceSelect();
    // Gamer review 76: a confirmed move gets its own soft travel ping (the footsteps follow on arrival); opening the
    // place the player is already standing on keeps only the choice cut.
    if (node.node_id !== currentNodeId) window.setTimeout(playMapTravel, 70);
    runFrameCue("map-ripple", currentChapterId);
    document.body.classList.add("signal-transition");
    setMapNotice(null);
    nodeMoveTimerRef.current = window.setTimeout(() => {
      nodeMoveTimerRef.current = null;
      document.body.classList.remove("signal-transition");
      nodeMoveInFlightRef.current = false;
      if (useGameStore.getState().currentScreenId !== "CHAPTER_MAP") return;
      const before = useGameStore.getState();
      const logBefore = before.survivalLog;
      const nodeBefore = before.currentNodeId;
      // Opening the current node (rest, re-search) keeps an optional travel target, as eventRunner.enterNode does.
      if (canDeferTravel && travelTarget?.node_id !== node.node_id && node.node_id !== nextTravelNodeId && node.node_id !== currentNodeId) {
        store.appendSurvivalLog(`선택 탐색 보류: ${travelTarget?.name ?? pendingTravel?.targetNodeId} 대신 ${node.name} 경로를 선택했다.`);
        store.setPendingTravel(null);
      }
      eventRunner.enterNode(node.node_id);
      const after = useGameStore.getState();
      if (after.currentScreenId === "CHAPTER_MAP") {
        const lastBefore = logBefore[logBefore.length - 1];
        const anchor = lastBefore === undefined ? -1 : after.survivalLog.lastIndexOf(lastBefore);
        const added = anchor >= 0 ? after.survivalLog.slice(anchor + 1) : after.survivalLog.slice(-3);
        const said = [...added].reverse().find((line) => /^(잠긴 |탈출 보류|이동 목표|거점 안정화|기한 |선택 탐색)/u.test(line));
        if (said) setMapNotice(said);
        else if (after.currentNodeId === nodeBefore) setMapNotice("이곳에서 지금 열 수 있는 사건·휴식·추가 탐색이 없습니다. 밝은 구역으로 이동하세요.");
      }
      markInteraction("map_node_select", startedAt, {
        chapterId: currentChapterId,
        nodeId: node.node_id,
        nodeType,
        transitionMs: SIGNAL_CUT_MS,
      });
    }, SIGNAL_CUT_MS);
  };

  // Gamer review 89/48: each place on the map carries a small crop of the scene it opens onto — the art its events already use.
  const nodeArtByNode = assignNodeArt(chapter, (artKey) => contentLoader.resolveImageUrl(chapter.chapter_id, artKey, bgPath));
  const nodeArtUrl = (nodeId: string): string | null => nodeArtByNode.get(nodeId) ?? null;

  const getNodeType = (nodeId: string) => {
    const node = chapter.nodes.find((entry) => entry.node_id === nodeId);
    if (isRestEligibleNode(chapter.chapter_id, node)) return "safehouse";
    const events = chapter.events.filter((event) => event.node_id === nodeId);
    const types = events.map((event) => String(event.event_type).toLowerCase());
    if (types.some((type) => type === "battle" || type === "boss")) return "combat";
    if (types.some((type) => type === "loot" || type === "search" || type === "exploration")) return "search";
    return "story";
  };

  // Wide screens open scrolled to the board, so both rows stand in the side panel there.
  const restAdviceBox = restTip ? (
    <div className="map-rest-advice tactical-frame" data-map-rest-advice={restTip.option.kind} role="note">
      <p><strong>{restTip.cause}</strong> · {restLine}</p>
      <button type="button" className="secondary-action tactical-frame" data-map-rest-go="true" onClick={goRest}>{restPlaceName === "이곳" ? "쉬기" : "쉬러 가기"}</button>
    </div>
  ) : null;
  let hiddenWarnings = 0;
  let manyWarnings = false;
  const goalRow = chapter.chapter_id === "CH01" ? null : <RouteGoalPanel where="map" visibleNodeIds={visibleNodeIds} samePlace={routeSamePlace && nextActionTitle.includes("노리는 길")} deadlineFirst={deadlineComesFirst} />;

  return (
    <main className="screen-container map-screen" style={{ backgroundImage: bgImage ? `linear-gradient(rgba(5,7,8,0.5), rgba(5,7,8,0.82)), url('${bgImage}')` : undefined }}>
      <div className="scanline-overlay" />
      <section className="map-layout" style={{ position: "relative", zIndex: 10 }}>
        <aside className="map-info glass-panel tactical-frame" style={{ border: "none", background: "rgba(5, 7, 8, 0.75)" }}>
          <header>
            <p className="eyebrow" data-text="현장 시야">현장 시야</p>
            <h1 style={{ fontFamily: "var(--heading-font)", textTransform: "none" }}>{currentNode?.name ?? "작전 시작 지점"}</h1>
          </header>
          {compactMap && currentNode?.description ? null : (
            <div className="map-current-description">
              <p style={{ fontSize: "0.95rem", lineHeight: "1.6", color: "var(--text-main)" }}>{currentNode?.description ?? "진입 가능한 구역을 선택해 다음 작전 목표로 이동합니다."}</p>
            </div>
          )}

          {compactMap ? null : restAdviceBox}
          {compactMap ? null : goalRow}
          <div className="map-meta">
            {/* r290: the clock stands in the HUD over this same screen; its row is gone. */}
            <div className="status-chip tactical-frame" style={{ width: "100%", background: repeatActionsRemaining > 0 ? "rgba(156, 207, 214, 0.08)" : "rgba(227,75,75,0.10)", color: repeatActionsRemaining > 0 ? "var(--text-main)" : "#ffb0a8", justifyContent: "start" }}>추가 탐색: {repeatActionsRemaining}/{chapter.field_action_budget}</div>
            {activeDeadlines.map((row) => (
              <div key={row.deadline.questId} className={`status-chip tactical-frame map-deadline-row${row.urgent ? " is-urgent flicker-anim" : ""}`} data-map-deadline={row.deadline.questId} style={{ width: "100%", justifyContent: "start" }}>
                <span className="map-deadline-row-label">{row.urgent ? "기한 임박" : "기한"} · {row.deadline.label}</span>
                <span className="map-deadline-row-meta">{row.finalName ? `${row.finalName}${row.placeId !== row.finalId && row.placeName ? ` (${row.placeName} 사건 먼저)` : ""} · ` : ""}<strong className={row.late ? "is-over" : undefined} data-map-deadline-route={row.deadline.questId} data-map-deadline-route-hours={row.routeHours ?? undefined} title="이동 시간과 길목 사건에 드는 시간을 더한 값. 교전은 이긴 것으로 셉니다.">{deadlineClockText(row.hoursLeft, row)}</strong></span>
              </div>
            ))}
            {missedDeadlines.map((entry) => (
              <div key={entry.questId} className="status-chip tactical-frame map-deadline-row map-deadline-row--missed" data-map-deadline-missed={entry.questId} style={{ width: "100%", justifyContent: "start" }}>
                <span className="map-deadline-row-label">기한 실패 · {entry.label}</span>
                <span className="map-deadline-row-meta">기한 안에 닿지 못했다</span>
              </div>
            ))}
            {currentNode && isRestEligibleNode(chapter.chapter_id, currentNode) ? <div className="status-chip tactical-frame" style={{ width: "100%", background: "rgba(156, 207, 214, 0.12)", justifyContent: "start" }}>휴식 가능 구역</div> : null}
            {/* r281: where to go next is said by the 「다음 행동」 button; this line stays for a move target somewhere else. */}
            {travelTarget && travelTarget !== goalPlace && travelTarget !== nextMoveNode ? <div className={holdMove || goalLead ? "status-chip tactical-frame" : "status-chip tactical-frame flicker-anim"} data-travel-objective={pendingTravel?.eventId} style={{ width: "100%", background: holdMove || goalLead ? undefined : "rgba(219,176,92,0.16)", color: holdMove || goalLead ? undefined : "var(--gold-color)", justifyContent: "start" }}>{targetLabel}: {travelTarget.name}</div> : null}
            {canDeferTravel ? <button type="button" className="secondary-action tactical-frame" data-testid="defer-optional-travel" onClick={() => {
              playChoiceSelect();
              store.appendSurvivalLog(`선택 탐색 보류: ${travelTarget?.name ?? pendingTravel?.targetNodeId} 경로는 지도에 남겼다.`);
              store.setPendingTravel(null);
            }}>선택 탐색 건너뛰기</button> : null}
            {lockedKeyReasons.map((entry) => <div key={entry.eventId} className="status-chip tactical-frame map-locked-key-row" data-locked-key-event={entry.eventId} title={entry.reason} style={{ width: "100%", background: "rgba(227,75,75,0.12)", color: "#ffb0a8", justifyContent: "start", whiteSpace: "normal" }}><span>{entry.closed ? "닫힌 사건" : "잠긴 사건"} · {entry.title}</span><span className="map-locked-key-why">{entry.closed ? entry.readable : `열리려면 · ${entry.readable}`}</span>{entry.closed && !atExit && exitNames ? <span className="map-locked-key-why" data-map-closed-next="true">남은 길 · {exitNames}에서 「손실을 안고 탈출」</span> : null}</div>)}
            {otherLockedKeyRows.length > 0 ? <details className="map-lock-full tactical-frame" data-map-lock-full="true"><summary role="button">잠긴 핵심 구역 · 열리는 조건 전문 ({otherLockedKeyRows.length})</summary>{otherLockedKeyRows.map((row) => <p key={row.nodeId} data-map-lock-full-node={row.nodeId}><strong>{row.name}</strong> {row.text}</p>)}</details> : null}
            {canReturnToResult && nextStep?.kind !== "result" ? <button type="button" className="secondary-action tactical-frame" data-testid="return-to-chapter-result" onClick={() => {
              playChoiceSelect();
              store.setScreen("RESULT");
            }}>정산으로 돌아가기</button> : null}
            {chapter.exit_node_ids?.includes(currentNodeId ?? "") ? (lockedKeyEvents.length === 0
              ? <div className="status-chip tactical-frame flicker-anim" data-exit-state="ready" style={{ width: "100%", background: "var(--gold-color)", color: "#000", fontWeight: 900 }}>탈출 경로 준비 완료</div>
              : <div className="status-chip tactical-frame" data-exit-state="held" style={{ width: "100%", background: "rgba(227,75,75,0.14)", color: "#ffb0a8", justifyContent: "start", whiteSpace: "normal" }}>{lockedKeyAllClosed ? (openableHere ? "탈출 보류 · 남은 핵심 사건이 닫혀 더는 열 수 없습니다. 「이곳 사건 열기」는 이곳에 남은 사건부터 엽니다 — 그 뒤 다시 누르면 손실을 안고 탈출합니다." : "탈출 보류 · 남은 핵심 사건이 닫혀 더는 열 수 없습니다. 「손실을 안고 탈출」을 누르면 이 장을 마칩니다.") : openableHere ? "탈출 보류 · 핵심 사건이 남았습니다. 「이곳 사건 열기」는 이곳에 남은 사건부터 엽니다 — 그 뒤 다시 누르면 손실을 안고 탈출합니다." : "탈출 보류 · 핵심 사건이 남았습니다. 「손실을 안고 탈출」을 누르면 남은 핵심 사건을 포기하고 이 장을 마칩니다."}</div>) : null}
          </div>


          {chapter.chapter_id === "CH01" ? <EndingCompass phoneFold /> : null}
        </aside>

        <div className="map-board glass-panel tactical-frame" style={{ border: "none", background: "rgba(0, 0, 0, 0.3)" }}>
          <header className="map-board-heading" data-map-head-fold={narrowHead ? (headOpen ? "open" : "closed") : undefined}>
            <h2>{chapterLabel(chapter.chapter_id)} 지역 지도</h2>
            {mapNoteRef && !(headFolded && goalId) ? <p ref={mapNoteRef} className={headFolded ? "map-head-fold-ending" : "choice-coach tactical-frame"} data-part1-map-note="true" role="note">{headFolded ? "밝은 구역은 이동 · 비용은 시간·소음·오염" : "밝게 켜진 구역을 누르면 바로 이동합니다. 카드에 적힌 시간·소음·오염이 그 이동으로 치르는 값입니다."}</p> : null}
            {narrowHead ? (
              <div ref={headFoldRowRef} className="map-head-fold-row" data-map-next-asking={askingNext ? "true" : undefined} data-map-head-fold-row="true" data-map-head-fold-has-ending={!headOpen && lastAxisFoldText && lastAxisEnding ? "true" : undefined}>
                {headOpen ? <p className="map-head-fold-line" data-map-head-fold-line="true">이동 규칙 · 다음 행동 · 경로</p> : (
                  <button {...nextProps} {...(showNextBar ? { "aria-hidden": true, tabIndex: -1 } : {})} disabled={!nextStep} className="map-do-next map-do-next--row">
                    <span className="map-head-fold-line" data-map-head-fold-line="true" data-map-head-fold-moved={lastAxisFoldText ? "true" : undefined}>
                      {askLine ?? <><span className="map-head-fold-line__label">다음 행동</span>{` ${nextIsRecovery ? nextTitle : rowTitle}${nextStep?.kind === "bag" ? ` · ${bagItem!.name}` : ""}`}{nextIsRecovery ? null : deadlineWhy ? <span data-map-deadline-why="true">{` · ${deadlineWhy}`}</span> : !holdMove && suggestedDeadlineNote && suggestedHoursLeft !== null && suggestedTight && !((travelTarget || goalLead) && !suggestedNode) ? <span className="map-head-fold-line__tight" data-map-head-fold-deadline="true">{` · ${suggestedHoursLeft <= 0 ? "기한 실패" : `도착 뒤 기한 ${hoursText(suggestedHoursLeft)}${suggestedNeed > 0 ? `, 거기까지 최단 ${hoursText(suggestedNeed)}` : " 남음"}`}`}</span>
                        : lateDeadlineText ? <span className="map-head-fold-line__tight" data-map-head-fold-late="true">{` · ${lateDeadlineText}`}</span> : null}{lastAxisFoldText ? <span className="map-head-fold-line__moved" data-map-head-fold-axis="true"><span className="map-head-fold-line__label">방금</span>{` ${lastAxisFoldText}`}</span> : null}</>}
                    </span>
                    {nextVerb ? <span className="map-do-next__go">{nextVerb}</span> : null}
                  </button>
                )}
                {askingNext && !headOpen ? cancelNext : <button type="button" className="secondary-action tactical-frame" data-map-head-fold-toggle="true" aria-expanded={headOpen} aria-controls={`map-route-help map-help-fold map-next-action${showRouteAxes ? " map-route-axes" : ""}`} aria-label={headOpen ? "접기 이동 규칙·다음 행동·경로" : "펼치기 이동 규칙·다음 행동·경로"} onClick={() => setHeadOpen((value) => !value)}>{headOpen ? "접기" : "펼치기"}</button>}
                {/* r246: the ending line stands under the row at the row's full width (in r245 it shared the narrow column beside the button: five lines at 320). */}
                {!headOpen && lastAxisFoldText && lastAxisEnding ? <p className="map-head-fold-ending" data-map-head-fold-ending="true">{lastAxisEnding}</p> : null}
              </div>
            ) : null}
            {/* r205: the help under the title was five paragraphs on a 375 phone. The one line that names the two buttons stays (it is the aria-describedby text of the map); the exit, travel and
                hour rules (same sentences as before, r197 / StatsModal data-stat-rule) fold behind 「이동 규칙 더 보기」. */}
            {/* Next to the board: arriving on a phone scrolls the top of this header under the HUD. */}
            {compactMap ? goalRow : null}
            {compactMap ? restAdviceBox : null}
            {requiredPlacesLine && !goalInRow && !(compactMap && restTip) ? <p className="map-required-places" data-map-required-places="true">{headFolded && requiredPlacesShort && !manyPlaces ? requiredPlacesShort : requiredPlacesLine}</p> : null}
            <p id="map-route-help">밝은 구역 = 이동 · 「이곳 사건 열기」 = 이곳의 사건·휴식·추가 탐색</p>
            <details id="map-help-fold" className="map-help-fold tactical-frame" data-map-help-fold="true" onToggle={(toggle) => { if ((toggle.currentTarget as HTMLDetailsElement).open) setHelpFoldOpens((count) => count + 1); }}>
              <summary role="button">이동 규칙 더 보기</summary>
              {helpFoldOpens > 0 ? <AxisStatNote className="map-route-rule" dataName="data-map-axis-stat-note" reopened={helpFoldOpens > 1} /> : null}
              <p className="map-route-rule" data-map-rule="field-actions">추가 탐색은 수색을 마친 구역을 다시 탐색할 수 있는 횟수입니다.</p>
              <p className="map-route-rule" data-map-rule="exit-hold">출구에서 「탈출 보류」일 때 누르면 남은 일을 버리고 탈출합니다.</p>
              <p className="map-route-rule" data-map-rule="travel-detour">이동 목표가 걸려 있으면 처음 들른 경유 노드는 이동만 하고 사건이 열리지 않습니다. 열 수 있는 사건이 있으면 해당 구역을 다시 눌러 엽니다.</p>
              <p className="map-route-rule" data-map-rule="optional-travel-defer">선택 탐색 목표가 걸린 채 다른 길을 누르면 그 목표는 자동으로 보류됩니다.</p>
              {combatAhead ? <p className="map-combat-hour-note" data-map-combat-hour="true">이동 시간은 카드마다 적혀 있습니다. 교전은 이기든 지든 1시간이 더 흐릅니다.</p> : null}
              {combatAhead ? <p className="map-route-rule" data-map-rule="sure-card-price">손패에서 성공률이 높은 카드는 성공하면 기력이 더 듭니다. 가장 낮은 카드는 추가 비용이 없습니다. 「성공 시 기력 −N」은 기본 소모를 포함한 총량입니다. 기력은 휴식과 장이 바뀔 때의 하룻밤으로 돌아옵니다.</p> : null}
            </details>
            <section ref={primaryActionRef} id="map-next-action" className="map-primary-action tactical-frame" aria-label="다음 이동 요약">
              {/* r290: while the bar carries the next action, this copy of it is scrolled away and is not read a second time. */}
              <div aria-hidden={showNextBar || undefined}>
                <p className="eyebrow">다음 행동</p>
                <strong>{nextTitle}</strong>
                {travelTarget && !travelBlocked && (goalLead || !holdMove) && !otherTaskHere ? <small>{targetLabel} · {travelTarget.name}{targetNeedsIntermediateStep ? ` · ${railStep!.name} 경유` : ""}{requiredPlaces.places.length > 0 && !requiredPlaces.places.includes(travelTarget.name) && !(goalLead && suggestedNode === travelTarget) ? " · 필수 목표 장소 아님" : ""}</small> : null}
                <small className="map-primary-action-detail" data-map-next-detail="true">{askLine ?? (nextStep?.kind === "rest" ? restLine : nextStep?.kind === "bag" ? bagLine : nextActionDetail)}{!holdMove && suggestedDeadlineNote && !((travelTarget || goalLead) && !suggestedNode) ? <span className={`map-primary-action-deadline-note${suggestedTight ? " is-tight" : ""}`} data-map-next-deadline="true">{suggestedDeadlineNote}</span> : lateDeadlineText ? <span className="map-primary-action-deadline-note is-tight" data-map-next-late="true">{lateDeadlineText}</span> : null}</small>
              </div>
              <div className="map-primary-action-chips">
                {nextStep ? <button {...nextProps} {...(showNextBar ? { "aria-hidden": true, tabIndex: -1 } : {})} className="primary-action tactical-frame map-do-next map-do-next--box">{nextVerb}</button> : null}
                {cancelNext}
                <span className="status-chip tactical-frame" title="이미 뒤진 수색 구역을 장마다 정해진 횟수만큼 다시 뒤질 수 있습니다. 표시된 구역에서 현재 위치를 다시 누르면 씁니다.">{repeatActionsRemaining > 0 ? `추가 탐색 ${repeatActionsRemaining}회 남음` : "추가 탐색 모두 씀"}</span>
                {deadline ? <span className="status-chip tactical-frame map-primary-deadline">기한 {describeDeadline(deadline, elapsedHours, store.chapterEnteredAt)}</span>
                  : nearestDeadline ? <span className="status-chip tactical-frame map-primary-deadline-calm">기한 {describeDeadline(nearestDeadline.deadline, elapsedHours, store.chapterEnteredAt)}</span> : null}
              </div>
            </section>
            {/* r223 (rubric 10): the four route axes sit right under the 「다음 행동」 summary, above the warnings, so they are on the first screen with it. */}
            {showRouteAxes ? <p id="map-route-axes" className="map-route-axes tactical-frame" data-map-route-axes="true" role="note" title="네 경로에 따라 결말이 갈립니다. 풀이는 「내 정보」의 「용어 풀이」에 있습니다.">{routeAxesText}{lastAxisText ? <span className="map-route-axes__last" data-map-axis-last="true">{` · ${lastAxisText}`}</span> : null}{lastAxisWhat ? <span className="map-route-axes__what" data-map-axis-what="true">{` ${lastAxisWhat}`}</span> : null}{lastAxisEnding ? <span className="map-route-axes__what" data-map-axis-ending="true">{` ${lastAxisEnding}. 다음부터는 장 정산에서 봅니다.`}</span> : null}{lastAxisWhat ? <AxisExplainedMarker /> : null}{lastAxisEnding ? <AxisEndingMarker /> : null}</p> : null}
            {recoveryWarning && nextStep?.kind !== "bag" ? <p className="map-recovery-warning tactical-frame" data-map-recovery-warning="true" role="note" style={{ color: "var(--primary-color)" }}>{recoveryWarning}</p> : null}
            {infectionNote ? <p className="map-recovery-warning tactical-frame" data-map-infection-note="true" role="note" style={{ color: "var(--primary-color)" }}>{infectionNote}</p> : null}
            {interruptedFightNote ? <p className="map-recovery-warning tactical-frame" data-map-battle-resume-note="true" data-part1-battle-resume-note="true" role="note">{interruptedFightNote}</p> : null}
            {strainLine ? <p className="map-recovery-warning map-strain-line tactical-frame" data-map-strain-line="true" role="note" style={{ color: "var(--gold-color)" }}>{strainLine}</p> : null}
            {arrivalNote ? <p className="map-action-notice status-chip tactical-frame" role="status" aria-live="polite" data-map-action-notice="true">{arrivalNote}</p> : null}
            <div className="map-board-tools">
              {/* r275: with one way on, both places are in view and the two buttons that scroll to them are left out. */}
              {onlyWay ? null : <button type="button" className="secondary-action tactical-frame" data-map-focus="current" onClick={() => focusMapNode(currentNodeId ?? chapter.entry_node_id)}>{currentNodeId ? "내 위치 보기" : "시작 위치 보기"}</button>}
              {/* r281: one filled button. It steps aside while 「다음 행동」 is this place's own scene. */}
              {currentNode && nextStep?.kind !== "open" && nextStep?.kind !== "scene" ? <button type="button" className="secondary-action tactical-frame" data-map-open-current="true" data-map-open-current-state={currentHasAction ? "ready" : "empty"} data-map-open-current-repeat={searchHere ? "true" : undefined} disabled={!currentHasAction} title={currentHasAction ? undefined : "이곳에서 지금 열 수 있는 사건·휴식·추가 탐색이 없습니다. 밝은 구역으로 이동하세요."} onClick={() => { if (currentHasAction) selectMapNode(currentNode); }}>{!currentHasAction ? "이곳은 열 것 없음" : chapter.exit_node_ids?.includes(currentNode.node_id) && lockedKeyEvents.length > 0 && !openableHere ? "손실을 안고 탈출" : restHere && !hasLocalEvent ? "은신처 열기" : searchHere ? `다시 수색 · ${repeatActionsRemaining}회 남음` : "이곳 사건 열기"}</button> : null}
            </div>
          </header>
          <div ref={canvasRef} className="map-canvas" data-map-only-way={onlyWay ? "true" : undefined} data-map-layout={wideMap ? "wide" : "column"} style={{ height: mapLayout.height }} aria-describedby="map-route-help" onPointerDown={handleCanvasPointerDown} data-map-auto-focus-node={autoFocusNodeId ?? chapter.entry_node_id}>
          {/* Gamer review 49: on phones the drawing sits at the top at its own aspect; the rest of the tall node field
              now lies on a blurred, darkened stretch of the same image (same file, no extra download) instead of flat black. */}
          {mapImage ? <img className="map-canvas-backdrop" src={mapImage} alt="" aria-hidden="true" /> : null}
          {mapImage ? <img className="map-canvas-raster" src={mapImage} srcSet={mapSrcSet} sizes={mapRasterSizes} alt="" aria-hidden="true" decoding="async" draggable={false} /> : null}
          <div className="map-canvas-grid" aria-hidden="true" />
          <svg className="map-lines" viewBox={`0 0 ${mapLayout.width} ${mapLayout.height}`} preserveAspectRatio="none" aria-hidden="true">
            {shownNodes.flatMap((node) => node.connections.map((connection) => {
              const target = shownNodes.find((entry) => entry.node_id === connection.to);
              if (!target) return null;
              const active = node.node_id === currentNodeId || target.node_id === currentNodeId;
              const visited = visitedNodes.includes(node.node_id) && visitedNodes.includes(target.node_id);
              return <line key={`${node.node_id}-${connection.to}`} data-map-from={node.node_id} data-map-to={target.node_id} x1={mapLayout.points[node.node_id].x} y1={mapLayout.points[node.node_id].y + (onlyWay ? (node === onlyWay ? 0.5 : -0.5) * mapLayout.points[node.node_id].height : 0)} x2={mapLayout.points[target.node_id].x} y2={mapLayout.points[target.node_id].y + (onlyWay ? (target === onlyWay ? 0.5 : -0.5) * mapLayout.points[target.node_id].height : 0)} style={{ stroke: active ? "var(--accent-color)" : visited ? "rgba(156, 207, 214, 0.4)" : "rgba(255,255,255,0.22)", strokeWidth: active ? 2 : 1.2, strokeDasharray: active ? "none" : "4, 6" }} />;
            }))}
          </svg>

          {shownNodes.map((node) => {
            const isCurrent = node.node_id === currentNodeId;
            const isVisited = visitedNodes.includes(node.node_id);
            const isReachable = reachableIds.has(node.node_id);
            const isEntry = !currentNodeId && node.node_id === chapter.entry_node_id;
            const isTravelTarget = travelTarget?.node_id === node.node_id;
            const isHighlight = highlightNode === node;
            const highlightTarget = isHighlight && !isCurrent;
            const secondTarget = isTravelTarget && !isHighlight && !isCurrent;
            const isEnabled = isCurrent || isReachable || isEntry;
            const blockedConnection = connectionByTarget.get(node.node_id);
            const blockedReason = !isEnabled && blockedConnection?.requires?.length
              ? describeConditions(blockedConnection.requires, (itemId) => contentLoader.getItem(itemId)?.name_ko ?? itemId)
              : null;
            // r126 review (2026-10-03): 「아직 갈 수 없음」 was printed only on key places (on the first CH01 map only on
            // 「샛강 비상계단」) while every other unconnected place said nothing. One rule now: every place the player cannot
            // step to from here says so, with how far it is by the roads open now (or that none leads there yet). Before the
            // first step the player stands nowhere, so the entry itself counts as one place on the way.
            const reachPath = !isEnabled
              ? findReachableMapPath(chapter.nodes, currentNodeId ?? chapter.entry_node_id, node.node_id, (requires) => checkConditions(requires, store))
              : [];
            const reachVia = reachPath.length > 0 ? reachPath.length - (currentNodeId ? 2 : 1) : 0;
            // r127 review (2026-10-09): one wording for visited and unvisited places; the two labels read as different rules.
            const reachLabel = "아직 갈 수 없음";
            // On a 152px card the line wraps anyway; it is drawn as two lines (state, then the way) so no 「·」 dangles.
            const reachDetail = isEnabled ? null
              : isTravelTarget && targetNeedsIntermediateStep && railStep ? `${railStep.name} 거쳐서`
              : reachVia > 0 ? `${reachVia}곳\u00a0너머`
              : "이어진 길 없음";
            const reachLine = reachDetail ? `${reachLabel} · ${reachDetail}` : null;
            const accessNote = !isEnabled && !blockedReason ? reachLine : null;
            const nodeType = getNodeType(node.node_id);
            const nodeThumb = nodeArtUrl(node.node_id);
            // Gamer review 30: point at the places an extra search can actually be spent on (a completed repeatable event, budget left).
            const canResearch = repeatActionsRemaining > 0 && chapter.events.some((event) => event.node_id === node.node_id && event.repeatable && store.completedEvents.includes(event.event_id));
            // Gamer review 30 (2026-10-11): say what an extra search here can still turn up — the items the repeatable
            // event's loot tables and grants hold (the roll itself is seeded by the runner, so this is the pool, not a promise).
            const researchPreview = canResearch ? (() => {
              const pool = new Map<string, { name: string; qty: string }>();
              const addItem = (itemId: string, min: number, max: number) => {
                const item = contentLoader.getItem(itemId);
                if (!item || !isItemEligibleForChapter(item, currentChapterId) || pool.has(itemId)) return;
                pool.set(itemId, { name: item.name_ko, qty: max > min ? `${min}~${max}` : String(min) });
              };
              for (const event of chapter.events) {
                if (event.node_id !== node.node_id || !event.repeatable || !store.completedEvents.includes(event.event_id)) continue;
                for (const effect of [...event.on_enter_effects, ...event.choices.flatMap((choice) => choice.effects), ...event.on_complete_effects]) {
                  if (effect.op === "grant_loot_table") {
                    for (const entry of contentLoader.getLootTable(effect.target)?.entries ?? []) {
                      const min = Math.max(1, Math.floor(Number(entry.qty_min ?? 1)));
                      addItem(entry.item_id, min, Math.max(min, Math.floor(Number(entry.qty_max ?? min))));
                    }
                  } else if (effect.op === "grant_item") {
                    const qty = Math.max(1, Math.floor(Number(effect.value ?? 1)) || 1);
                    addItem(effect.target, qty, qty);
                  }
                }
              }
              const rows = Array.from(pool.values());
              if (rows.length === 0) return null;
              const shown = rows.slice(0, 3).map((row) => `${row.name} ${row.qty}`).join(" · ");
              return rows.length > 3 ? `${shown} 외 ${rows.length - 3}가지` : shown;
            })() : null;
            // r260: what one more search here costs and whether it can move a required goal, from the cards that can be picked now.
            const researchPrice = canResearch ? (() => {
              const repeats = chapter.events.filter((event) => event.node_id === node.node_id && event.repeatable && store.completedEvents.includes(event.event_id));
              const costs = repeats.flatMap((event) => event.choices.filter((choice) => checkConditions(choice.conditions ?? [], store)).map((choice) => ({
                hours: resolveChoiceTimeCost(event, choice),
                noise: choice.effects.reduce((sum, effect) => effect.op === "add_stat" && effect.target === "noise" ? sum + Number(effect.value ?? 0) : sum, 0),
              })));
              if (costs.length === 0) return null;
              const range = (values: number[], sign = "") => { const low = Math.min(...values); const high = Math.max(...values); return low === high ? `${sign}${low}` : `${sign}${low}~${high}`; };
              const ids = new Set(repeats.map((event) => event.event_id));
              const goal = requiredObjectiveEventIdsAt(chapter, node.node_id, { ...store, completedEvents: store.completedEvents.filter((id) => !ids.has(id)) }, (id) => ids.has(id)).length > 0;
              return `1회 ${range(costs.map((cost) => cost.hours))}시간 · 소음 ${range(costs.map((cost) => cost.noise), "+")} · 필수 목표 ${goal || (goalPlace === node && goalLead === requiredLead) ? "관련" : "무관"}`;
            })() : null;
            // Gamer review 30/45: a cleared place still costs the same hours to walk to. Say so before the move, but only
            // when every event there is actually finished — a scene that is merely condition-locked may still open later.
            // Gamer review 47/50: boss and extraction are what close a chapter, so the map names the two nodes that
            // hold them — and whether the gate there is open or still waiting on a condition.
            const keyEventsHere = chapter.events.filter((event) => event.node_id === node.node_id
              && ["boss", "extraction"].includes(String(event.event_type ?? "").toLowerCase())
              && !store.completedEvents.includes(event.event_id));
            const lockedKeyHere = moveCheck(node).lockedKeyHere;
            const keyAllClosed = lockedKeyHere.length > 0 && lockedKeyHere.every((entry) => entry.closed);
            // UI polish 2026-10-03 (r124 review 50): 「동작 접근 암거」 read 「핵심 사건 · 잠김」 yet its other scenes opened the
            // moment the player arrived. When something else here can open, the card says that first and names the shut
            // key event as a note, so the map agrees with what arrival does.
            const lockedKeyIds = new Set(lockedKeyHere.map((entry) => entry.eventId));
            const otherOpenableHere = lockedKeyHere.length > 0 && (node.event_ids ?? []).some((eventId) => !lockedKeyIds.has(eventId)
              && !store.completedEvents.includes(eventId) && eventRunner.canOpenEvent(eventId));
            const keyEventState = keyEventsHere.length === 0 ? null
              : lockedKeyHere.length === 0 ? "open"
              : otherOpenableHere ? "partial" : "locked";
            // UI polish 2026-10-03 (gamer review 50): a locked key node also says what opens it, and where that is.
            const keyLockWhyFull = lockedKeyHere.length > 0 ? lockedKeyHere.map((entry) => lockReasonWithPlace(entry.reason, chapter.events, chapter.nodes, { nodeId: node.node_id, selfTitles: lockedKeyHere.map((row) => row.title) })).join(" · ") : null;
            const keyLockWhy = lockedKeyHere.length > 0 ? lockedKeyHere.map((entry) => entry.closed ? entry.short : lockReasonWithPlace(entry.reason, chapter.events, chapter.nodes, { nodeId: node.node_id, selfTitles: lockedKeyHere.map((row) => row.title), maxNames: 2 })).join(" · ") : null;
            // r125 bug 3 (2026-10-03): on the first CH01 map 「샛강 비상계단」 read 「열 수 있는 사건 있음」 though no road led there
            // yet. The 「아직 갈 수 없음」 line (reachLine, above) now covers every place, key or not.
            const keyLockShort = keyLockWhy ? compactLockReason(keyLockWhy, lockedKeyHere.map((entry) => entry.title)) : null;
            const keyLockLine = !keyLockShort ? null
              : keyEventState === "partial" ? `${lockedKeyHere.length === 1 && lockedKeyHere[0].title.length <= 8 ? `「${lockedKeyHere[0].title}」` : `사건 ${lockedKeyHere.length}개`} ${keyAllClosed ? "닫힘" : "잠김"} · ${keyLockShort}`
              : keyAllClosed ? keyLockShort : `열리려면 · ${keyLockShort}`;
            const keyLockLineFull = !keyLockWhyFull ? null
              : keyEventState === "partial" ? `${lockedKeyHere.map((entry) => `「${entry.title}」`).join("·")} ${keyAllClosed ? "닫힘" : "잠김"} · ${keyLockWhyFull}`
              : keyAllClosed ? keyLockWhyFull : `열리려면 · ${keyLockWhyFull}`;
            const deadlinesHere = activeDeadlines.filter((row) => row.placeId === node.node_id);
            // A safehouse is never "spent": resting there is its own reason to walk back.
            const nodeEvents = chapter.events.filter((event) => event.node_id === node.node_id);
            const nothingLeft = nodeEvents.length > 0 && !canResearch && !isRestEligibleNode(currentChapterId, node)
              && nodeEvents.every((event) => store.completedEvents.includes(event.event_id));
            const check = moveCheck(node);
            const { moveCost, deadlineWarning, lockedDeadEnd, missedBoss, closedObjectives, leavesObjectives, closedRequests, requestLoss, strandsTextFull, moveInfectionWarning, fatalMove, needsConfirmation, moveWarning } = check;
            const strandsTarget = Boolean(travelTarget && isReachable && node.node_id !== travelTarget.node_id && node.node_id !== currentNodeId
              && findReachableMapPath(chapter.nodes, node.node_id, travelTarget.node_id, (requires) => checkConditions(requires, store)).length === 0);
            const cutOff = isReachable && !isCurrent && !leavesObjectives && !lockedDeadEnd && !requestLoss ? cutOffBy(node.node_id) : null;
            const strandsText = missedBoss ? `보스 「${missedBoss.title}」 놓침${leavesObjectives ? ` · 필수 ${closedObjectives}개 놓침` : ""}`
              : lockedDeadEnd ? (closedObjectives > 0 ? `돌아올 길 없음 · 필수 ${closedObjectives}개 놓침` : "현재 돌아올 길 없음") : closedObjectives > 0 ? `가면 필수 목표 ${closedObjectives}개를 못 챙김` : `${travelTargetWord}로 돌아올 길 없음`;
            const moveRisk = moveCost ? travelCostText(moveCost) : null;
            const confirming = confirmMoveTo === node.node_id && needsConfirmation;
            const confirmingDeadline = confirming && check.deadlineOnly;
            // r233 (rubric 48): the button read the place name twice and every state/deadline/lock phrase twice (a visible line and the sr-only line).
            // The name is the visible span only; this one list is the states, and the visible lines it covers are aria-hidden below.
            const srStates = [requestLoss, blockedReason ? `잠긴 경로, 필요 조건: ${blockedReason}` : accessNote ? accessNote : moveRisk ? moveRisk : null, moveInfectionWarning, deadlineWarning?.text, ...deadlinesHere.map((row) => `${row.deadline.label} ${row.placeId === row.finalId ? "기한 장소" : "기한 길목"}, ${deadlineClockText(row.hoursLeft, row)}`), keyLockWhy ? (keyEventState === "partial" ? `${reachLine ? "도착하면 열 사건 있음" : "열 수 있는 사건 있음"}, ${keyLockLineFull}` : keyAllClosed ? `핵심 사건 닫힘, ${keyLockWhyFull}` : `핵심 사건 잠김, 열리려면 ${keyLockWhyFull}`) : null, blockedReason ? reachLine : null, strandsTarget || leavesObjectives || lockedDeadEnd ? strandsTextFull : null, isRestEligibleNode(currentChapterId, node) || nodeType === "safehouse" ? "은신처" : null, nothingLeft ? "남은 일 없음" : null].filter((line): line is string => Boolean(line));
            return (
              <button key={node.node_id} type="button" data-map-node-id={node.node_id} aria-current={isCurrent ? "location" : undefined} data-travel-target={isHighlight ? "true" : undefined} data-map-second-target={secondTarget ? "true" : undefined} className={`map-node tactical-frame ${isCurrent ? "current" : ""} ${isVisited ? "visited" : ""} ${isEnabled ? "reachable" : ""} ${highlightTarget ? "travel-target" : ""} ${nodeType}`} style={{ left: mapLayout.points[node.node_id].x, top: mapLayout.points[node.node_id].y, background: isCurrent ? "var(--accent-color)" : highlightTarget ? "linear-gradient(rgba(219,176,92,0.24), rgba(219,176,92,0.24)), rgba(8, 10, 11, 0.86)" : isEnabled ? "linear-gradient(rgba(156, 207, 214, 0.2), rgba(156, 207, 214, 0.2)), rgba(8, 10, 11, 0.84)" : "rgba(5, 7, 8, 0.85)", borderColor: isCurrent && !isHighlight ? "var(--accent-color)" : highlightTarget || (isHighlight && isCurrent) ? "var(--gold-color)" : secondTarget ? "rgba(219, 176, 92, 0.6)" : isEnabled ? "rgba(156, 207, 214, 0.5)" : "rgba(255, 255, 255, 0.15)", borderStyle: secondTarget ? "dashed" : undefined, color: isCurrent ? "#08262a" : "inherit", boxShadow: isCurrent ? isHighlight ? "0 0 0 2px var(--gold-color), 0 0 20px var(--accent-glow)" : "0 0 20px var(--accent-glow)" : highlightTarget ? "0 0 18px rgba(219,176,92,0.28)" : isEnabled ? "0 0 10px rgba(156, 207, 214, 0.1)" : "none", width: mapLayout.nodeWidth }} onClick={() => { if (isEnabled) pressNode(node); }} disabled={!isEnabled}>
                {nodeThumb ? <span className="map-node-thumb-frame" aria-hidden="true"><img className="map-node-thumb" src={nodeThumb} alt="" aria-hidden="true" loading="lazy" decoding="async" style={{ transformOrigin: `${thumbFocus(node.node_id).x}% ${thumbFocus(node.node_id).y}%` }} /></span> : null}
                <div className="map-node-icon">{NODE_KIND_WORD[nodeType] ?? ""}</div>
                <span className="map-node-name" title={[blockedReason ? `필요 조건: ${blockedReason}` : accessNote ? `${node.name}, ${accessNote}` : node.name, keyLockLineFull].filter(Boolean).join(" — ")}>{node.name}</span>
                {/* r230 (rubric 48): the button's name is its visible text plus this line (a replaced aria-label made axe report label-content-name-mismatch: the visible state/description was not in the name). */}
                {confirming ? <span className="sr-only" role="status">한 번 더 눌러 이동</span> : null}
                {srStates.length > 0 ? <span className="sr-only">{" — "}{srStates.join(", ")}</span> : null}
                {isCurrent ? <small className="map-node-state">{isHighlight && checkHere ? `현재 위치 · ${goalLead ? goalWord : "필수 목표"}` : isHighlight && targetOpensHere ? "현재 위치 · 이동 목표" : "현재 위치"}</small> : highlightTarget ? <small className="map-node-state">{highlightLabel}{isTravelTarget && highlightIsGoal ? " · 이동 목표" : ""}</small> : secondTarget ? <small className="map-node-state">{targetLabel}</small> : null}
                {/* r275: with the head folded the goal sentence of the place text is left to the 「다음 행동」 row; 「펼치기」 draws the whole text. */}
                {isCurrent && compactMap && node.description ? <small className="map-current-description" data-map-current-description="node">{goalInRow ? node.description.split(/(?<=\.)\s+/u).filter((sentence) => !sentence.includes("필수 목표")).join(" ") || node.description : node.description}</small> : null}
                {highlightTarget && isReachable && !keyEventState && nodeEvents.some((event) => !store.completedEvents.includes(event.event_id) && eventRunner.canOpenEvent(event.event_id)) ? <small className="map-node-gain" data-map-node-gain="true">새 사건 있음</small> : null}
                {nodeType === "safehouse" ? <small className="map-node-safehouse-label" aria-hidden="true">은신처</small> : null}
                {canResearch ? <small className="map-node-research" data-map-node-research="true">재수색 가능 · {repeatActionsRemaining}회 남음</small> : null}
                {canResearch ? <small className="map-node-research-preview" data-map-node-research-preview={researchPreview ? "items" : "count"}>{researchPreview ? `나올 수 있음 · ${researchPreview}` : "정해진 물품 없음"}</small> : null}
                {researchPrice ? <small className="map-node-research-preview" data-map-node-research-price="true">{researchPrice}</small> : null}
                {isEnabled && !isCurrent && nothingLeft ? <small className="map-node-spent" data-map-node-spent="true" aria-hidden="true">남은 일 없음</small> : null}
                {keyEventState ? <small className="map-node-key" data-map-node-key={keyEventState} aria-hidden={keyLockWhy ? "true" : undefined}>{keyEventState === "open" ? "핵심 사건" : keyEventState === "partial" ? (reachLine ? "도착하면 열 사건 있음" : "열 수 있는 사건 있음") : keyAllClosed ? "핵심 사건 · 닫힘" : "핵심 사건 · 잠김"}</small> : null}
                {reachLine ? <small className="map-node-reach" aria-hidden="true" data-map-node-reach={reachVia > 0 || (isTravelTarget && targetNeedsIntermediateStep) ? "via" : "none"}><span className="map-node-reach-state" style={{ display: "block" }}>{reachLabel}</span><span className="map-node-reach-way" style={{ display: "block", fontWeight: 600 }}>{reachDetail}</span></small> : null}
                {deadlinesHere.map((row) => <small key={row.deadline.questId} className={`map-node-deadline-place${row.urgent ? " is-urgent" : ""}`} data-map-node-deadline-place={row.deadline.questId}><span aria-hidden="true">{row.placeId === row.finalId ? "기한 장소" : "기한 길목"}</span> <strong aria-hidden="true">{row.late ? "못 닿음" : `${hoursText(row.hoursLeft)} 남음`}</strong>{isVisited && !isCurrent && !row.late && row.placeId === row.finalId && eventRunner.canOpenEvent(row.deadline.completionEventId) ? <span className="map-node-deadline-open" data-map-node-deadline-open={row.deadline.questId}>기한 의뢰 사건 남음</span> : null}</small>)}
                {isReachable && moveCost ? <small className="map-node-cost"><TravelCostChips cost={moveCost} infectionNow={infectionNow} /></small> : null}
                {/* r281 (r280 eval A): two warnings on a card, the worst first; the rest opens with the button under the board. The infection share stands once on the board's own line, and what the 「다음 행동」 line says about the clock is not said again on that card. */}
                {(() => {
                  const strands = strandsTarget || leavesObjectives || lockedDeadEnd;
                  const saidAbove = node === suggestedNode && (deadlineWarning?.kind === "tight" || deadlineWarning?.kind === "soon");
                  const warnings = [
                    confirming || strands ? <small key="strands" ref={confirming ? moveWarningRef : undefined} className="map-node-deadline-warning" aria-hidden="true" data-map-confirm-move={confirming ? node.node_id : undefined} data-map-node-strands-target={strandsTarget ? "true" : undefined} data-map-node-closed-objectives={closedObjectives > 0 ? closedObjectives : undefined} title={moveWarning ?? undefined}>{confirming ? `${moveWarning} 한 번 더 눌러 이동` : strandsText}</small> : null,
                    fatalMove && !confirming ? <small key="fatal" className="map-node-risk-warning" aria-hidden="true" data-map-node-risk-warning="fatal">이 이동이면 감염 위험 100% · 기록이 끝납니다</small> : null,
                    isReachable && deadlineWarning && !confirmingDeadline && !saidAbove ? <small key="deadline" className="map-node-deadline-warning" aria-hidden="true" data-map-node-deadline={deadlineWarning.kind} title={deadlineWarning.text}>{deadlineWarning.kind === "over" ? "가면 기한 놓침" : deadlineWarning.text}</small> : null,
                    requestLoss ? <small key="request" className="map-node-deadline-warning" aria-hidden="true" data-map-request-loss={closedRequests.length}>{requestLoss}</small> : null,
                    cutOff ? <small key="road" className="map-node-deadline-warning" data-map-road-loss={cutOff.node_id}>{cutOff.name} 쪽 길 끊김</small> : null,
                    blockedReason ? <small key="need" className="map-node-need" aria-hidden="true" title={`필요 조건: ${blockedReason}`}>필요: {needText(blockedReason)}</small> : null,
                    keyLockLine ? <small key="lock" className="map-node-key-why" data-map-node-key-why="true" aria-hidden="true" title={keyLockLineFull ?? undefined}>{keyLockLine}</small> : null,
                  ].filter(Boolean);
                  hiddenWarnings += allWarnings ? 0 : Math.max(0, warnings.length - 2);
                  manyWarnings = manyWarnings || warnings.length > 2;
                  return allWarnings ? warnings : warnings.slice(0, 2);
                })()}
              </button>
            );
          })}
          </div>
          {manyWarnings ? <button type="button" className="secondary-action tactical-frame map-locked-fold" data-map-warnings-fold={allWarnings ? "open" : "closed"} aria-expanded={allWarnings} onClick={() => setAllWarnings((value) => !value)}><span>{allWarnings ? "구역 카드의 경고" : `구역 카드의 경고 ${hiddenWarnings}개 더`}</span><span aria-hidden="true">{allWarnings ? "접기 ▴" : "펼치기 ▾"}</span></button> : null}
          {foldableNodes.length > 0 ? <button type="button" className="secondary-action tactical-frame map-locked-fold" data-map-locked-fold={lockedOpen ? "open" : "closed"} aria-expanded={lockedOpen} onClick={() => setLockedOpen((value) => !value)}><span>아직 갈 수 없는 곳 {foldableNodes.length}곳</span><span aria-hidden="true">{lockedOpen ? "접기 ▴" : "펼치기 ▾"}</span></button> : null}
        </div>
      </section>
      {/* Portalled to <body>: the board's backdrop-filter and the screen's entrance transform would pin a fixed bar to the board. */}
      {typeof document !== "undefined" ? createPortal(
            <div ref={setMapBarElement} role="region" aria-label="다음 행동 안내" className="map-mobile-next tactical-frame map-screen-mobile-next" data-map-mobile-next={showNextBar ? "shown" : "hidden"} data-map-bar-alerts={barAlertCount} aria-hidden={showNextBar ? undefined : true}>
              <button {...nextProps} className="map-mobile-next-summary" disabled={!nextStep} tabIndex={showNextBar ? 0 : -1}>
                <span className="map-mobile-next-text">
                  <span className="eyebrow">다음 행동</span>
                  {askLine ?? <>
                    <strong>{nextTitle}</strong>
                    {nextStep?.kind === "rest" ? <small className="map-mobile-next-rest" data-map-bar-rest="true">{restBarLine}</small> : nextStep?.kind === "bag" ? <small className="map-mobile-next-rest" data-map-bar-bag="true">{bagLine}</small> : deadlineWhy ? <small data-map-bar-deadline-why="true">{deadlineWhy}</small> : null}
                    {barRecoveryLine ? <small className="map-mobile-next-alert" data-map-bar-recovery="true" style={{ color: "var(--primary-color)", fontWeight: 700 }}>{barRecoveryLine}</small> : null}
                    {barStrainLine ? <small className="map-mobile-next-alert" data-map-bar-strain="true" style={{ color: "var(--gold-color)" }}>{barStrainLine}</small> : null}
                    {goalBarLine && !nextIsRecovery && !nextActionTitle.includes("노리는 길") ? <small className="map-mobile-next-goal" data-map-bar-goal="true">{goalBarLine}</small> : null}
                    {barAlertMergedLine ? <small className="map-mobile-next-merged" data-map-bar-merged="true" style={{ color: "var(--primary-color)", fontWeight: 700 }}>{barAlertMergedLine}</small> : null}
                    {!holdMove && suggestedCost && nextStep?.kind === "move" && (offGoalMove || suggestedDeadlineNote || lateDeadlineText) ? <small>{[offGoalMove ? "필수 목표 밖" : "", suggestedDeadlineNote ? suggestedHoursLeft !== null && suggestedHoursLeft <= 0 ? "기한 실패" : `도착 뒤 기한 ${hoursText(suggestedHoursLeft!)} 남음` : lateDeadlineText ?? ""].filter(Boolean).join(" · ")}</small> : null}
                  </>}
                </span>
                {nextVerb ? <span className="map-do-next__go">{nextVerb}</span> : null}
              </button>
              {cancelNext}
              {/* r285: the bar says the route only right after a choice moved it; the standing values are above the board. */}
              {showRouteAxes && lastAxisText ? <p className="map-mobile-next-axes" data-map-bar-axes="true" data-map-bar-axes-fold={barAxesFold ? (barAxesOpen ? "open" : "folded") : undefined} title={`지금 경로. ${routeAxesText}${lastAxisText ? `. ${lastAxisText}` : ""}. ${AXIS_VS_STAT_SHORT}`}>{lastAxisEnding && lastAxisText ? <span className="map-mobile-next-axes__last" data-map-bar-axis-last="true">{lastAxisText}</span> : <>{barAxesFold ? <span className="map-mobile-next-axes__short" data-map-bar-axis-short="true">{`${lastAxisText} · ${AXIS_FIRST_MOVE_BAR_CORE}`}</span> : null}<span className="map-mobile-next-axes__full"><span className="map-mobile-next-axes__label">경로</span> {routeAxesShort}{lastAxisText ? <span className="map-mobile-next-axes__last" data-map-bar-axis-last="true">{` · ${lastAxisText}`}</span> : null}</span></>}{lastAxisWhatBar ? <span className="map-mobile-next-axes__what" data-map-bar-axis-what="true" data-map-bar-axis-ending={lastAxisEnding ? "true" : undefined}>{lastAxisWhatBar}</span> : null}</p> : null}
              {showRouteAxes && barAxesFold ? <button type="button" className="secondary-action map-mobile-next-axes-more" data-map-bar-axes-more={barAxesOpen ? "open" : "folded"} aria-expanded={barAxesOpen} aria-label={barAxesOpen ? "접기 ▴ 방금 바뀐 경로만 남기고 접기" : "펼치기 ▾ 네 경로와 풀이 보기"} tabIndex={showNextBar ? 0 : -1} onClick={() => setBarAxesOpen((value) => !value)}>{barAxesOpen ? "접기 ▴" : "펼치기 ▾"}</button> : null}
            </div>,
        document.body,
      ) : null}
    </main>
  );
};
