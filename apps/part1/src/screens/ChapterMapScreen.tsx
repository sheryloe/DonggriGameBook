import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { resolvePart1RuntimeAssetUrl } from "@donggrol/app-runtime/part1-assets";
import { useGameStore } from "../store/gameStore";
import type { MapNode } from "../types/game";
import { contentLoader } from "../loaders/contentLoader";
import { chapterLabel } from "../utils/koreanLabels";
import { eventRunner } from "../engine/eventRunner";
import { playChoiceSelect } from "../utils/audio";
import { startPart1Bgm } from "../utils/bgm";
import { applyFrameTone, runFrameCue, SIGNAL_CUT_MS } from "../utils/frameFx";
import { describeDeadline, getActiveDeadlines, isRestEligibleNode } from "../utils/survival";
import { markInteraction } from "../utils/telemetry";
import { checkConditions, describeConditions } from "../engine/conditions";
import { findReachableMapPath, layoutChapterMap } from "../utils/chapterMapLayout";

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
  return infection > 0 ? ` · 감염 +${infection}` : "";
}

// 「이동 2시간 · 소음 +0 · 오염 +0」: a cost of zero is not a cost; name only what the move spends.
function travelCostText(cost: { time: number; noise: number; contamination: number }): string {
  return [
    `이동 ${cost.time}시간`,
    cost.noise ? `소음 ${cost.noise > 0 ? "+" : ""}${cost.noise}` : null,
    cost.contamination ? `오염 ${cost.contamination > 0 ? "+" : ""}${cost.contamination}` : null,
  ].filter(Boolean).join(" · ") + travelInfectionNote(cost.contamination);
}

export const ChapterMapScreen: React.FC = () => {
  const store = useGameStore();
  const { currentChapterId, currentNodeId, visitedNodes, day, timeBlock, elapsedHours, fieldActionBudget, pendingTravel } = store;
  const chapter = contentLoader.getChapter(currentChapterId ?? "");
  const travelPath = chapter && pendingTravel?.chapterId === chapter.chapter_id
    ? findReachableMapPath(chapter.nodes, currentNodeId, pendingTravel.targetNodeId, (requires) => checkConditions(requires, store))
    : [];
  const nextTravelNodeId = travelPath[1] ?? null;

  useEffect(() => {
    applyFrameTone(currentChapterId);
    void startPart1Bgm({ chapterId: currentChapterId, screen: "map" });
  }, [currentChapterId]);

  const canvasRef = useRef<HTMLDivElement>(null);
  const lastAutoFocusKey = useRef<string | null>(null);
  const [canvasSize, setCanvasSize] = useState<{ width: number; heights: Record<string, number> }>({ width: 360, heights: {} });
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const measure = () => {
      const width = canvas.clientWidth;
      if (!width) return;
      const heights = Object.fromEntries(Array.from(canvas.querySelectorAll<HTMLElement>("[data-map-node-id]")).map((element) => [element.dataset.mapNodeId!, element.offsetHeight]));
      setCanvasSize((previous) => previous.width === width && JSON.stringify(previous.heights) === JSON.stringify(heights) ? previous : { width, heights });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    canvas.querySelectorAll("[data-map-node-id]").forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [chapter?.chapter_id]);

  useLayoutEffect(() => {
    const autoFocusNodeId = pendingTravel?.chapterId === currentChapterId
      ? nextTravelNodeId ?? currentNodeId
      : currentNodeId;
    if (!autoFocusNodeId || !canvasSize.width || Object.keys(canvasSize.heights).length === 0) return;
    const heightSignature = Object.entries(canvasSize.heights)
      .sort(([first], [second]) => first.localeCompare(second))
      .map(([nodeId, height]) => `${nodeId}:${height}`)
      .join("|");
    const focusKey = `${currentChapterId ?? "none"}:${currentNodeId ?? "none"}:${pendingTravel?.chapterId ?? "none"}:${pendingTravel?.targetNodeId ?? "none"}:${nextTravelNodeId ?? "none"}:${canvasSize.width}:${heightSignature}`;
    if (lastAutoFocusKey.current === focusKey) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const compactLandscape = window.matchMedia?.("(max-height: 600px) and (orientation: landscape)").matches;
    const settleTimer = window.setTimeout(() => {
      const button = Array.from(canvasRef.current?.querySelectorAll<HTMLButtonElement>("[data-map-node-id]") ?? []).find((element) => element.dataset.mapNodeId === autoFocusNodeId);
      if (!button) return;
      lastAutoFocusKey.current = focusKey;
      const rect = button.getBoundingClientRect();
      const top = Math.max(0, window.scrollY + rect.top - Math.max(96, (window.innerHeight - rect.height) / 2));
      window.scrollTo({ top, behavior: reduceMotion || compactLandscape ? "auto" : "smooth" });
    }, compactLandscape ? 0 : 180);
    return () => window.clearTimeout(settleTimer);
  }, [canvasSize.heights, canvasSize.width, currentChapterId, currentNodeId, pendingTravel?.chapterId, pendingTravel?.targetNodeId, nextTravelNodeId]);

  const nodeMoveInFlightRef = React.useRef(false);
  const nodeMoveTimerRef = React.useRef<number | null>(null);
  // Gamer review 64: a map press that opened nothing (locked event, travel target elsewhere, nothing left here) only wrote to
  // the survival log, which the map never shows — the press looked dead. The result of the press is said on the map.
  const [mapNotice, setMapNotice] = React.useState<string | null>(null);
  React.useEffect(() => () => {
    if (nodeMoveTimerRef.current !== null) window.clearTimeout(nodeMoveTimerRef.current);
    document.body.classList.remove("signal-transition");
  }, []);
  React.useEffect(() => { setMapNotice(null); }, [currentChapterId]);

  if (!chapter) {
    return <main className="screen-container screen-center"><p className="muted-copy glitch-text" data-text="지도 자료가 손상되었습니다.">지도 자료가 손상되었습니다.</p></main>;
  }

  const mapLayout = layoutChapterMap(chapter.nodes, canvasSize.width, canvasSize.heights);
  const currentNode = chapter.nodes.find((node) => node.node_id === currentNodeId);
  // The chapter is settled when an END_ route was taken, or when the player stands on an exit node
  // with nothing left to open there (the "지도에서 보완" dead end): offer the way back to the result.
  const lockedKeyEvents = eventRunner.lockedKeyEvents(chapter, currentNode);
  const exitNodeSettled = Boolean(currentNode && chapter.exit_node_ids?.includes(currentNode.node_id)
    && lockedKeyEvents.length === 0
    && (currentNode.event_ids ?? []).every((eventId) => store.completedEvents.includes(eventId) || !eventRunner.canOpenEvent(eventId)));
  // What 「현재 위치 열기」 will actually do on a held exit: open what is left here first, or take the loss exit.
  const openableHere = (currentNode?.event_ids ?? []).some((eventId) => !store.completedEvents.includes(eventId) && eventRunner.canOpenEvent(eventId));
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
  const mapSrcSet = mapAsset?.candidates
    .map((candidate) => `${resolvePart1RuntimeAssetUrl(candidate.src)} ${candidate.width}w`)
    .join(", ");
  const deadline = getActiveDeadlines(store, currentChapterId).find((row) => row.hoursLeft <= 6)?.deadline ?? null;
  // Gamer review 45: hours left on the nearest deadline, so a node can say whether this move spends them all.
  const nearestDeadline = getActiveDeadlines(store, currentChapterId)[0] ?? null;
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
  const mainQuestEventIds = new Set((chapter.quest_tracks ?? []).filter((quest) => quest.kind === "main").flatMap((quest) => [quest.entry_event_id, quest.completion_event_id].filter(Boolean)));
  // WI-156: a stranded exit never offers to skip a boss/extraction/main-quest target (the explicit
  // re-click on the exit is the loss exit); only optional targets can be deferred there.
  const travelEventIsKey = Boolean(travelEvent && (Number(travelEvent.priority ?? 0) >= 70 || ["boss", "extraction"].includes(String(travelEvent.event_type ?? "").toLowerCase()) || mainQuestEventIds.has(travelEvent.event_id)));
  const canDeferTravel = Boolean(
    travelTarget
    && travelEvent
    && !travelEventIsKey
    && !(pendingTravel?.sourceEventId && mainQuestEventIds.has(pendingTravel.sourceEventId))
    && (Number(travelEvent.priority ?? 0) < 70 || travelTargetIsStranded),
  );
  // Prefer a place not yet visited that still has something to open, then any unvisited place, then the rest.
  const nextStepRank = (node: MapNode): number => {
    const unvisited = !visitedNodes.includes(node.node_id);
    const openable = (node.event_ids ?? []).some((eventId) => !store.completedEvents.includes(eventId) && eventRunner.canOpenEvent(eventId));
    return (openable ? 2 : 0) + (unvisited ? 1 : 0);
  };
  const suggestedNode = travelTarget
    ? chapter.nodes.find((node) => node.node_id === nextTravelNodeId) ?? null
    : [...chapter.nodes]
      .filter((node) => reachableIds.has(node.node_id))
      .sort((left, right) => nextStepRank(right) - nextStepRank(left))[0] ?? null;
  const targetNeedsIntermediateStep = Boolean(travelTarget && suggestedNode && suggestedNode.node_id !== travelTarget.node_id);
  const targetIsHere = Boolean(travelTarget && travelTarget.node_id === currentNodeId);
  const targetRouteHint = travelTarget
    ? targetNeedsIntermediateStep ? `${suggestedNode!.name} 경유 · 현재 위치에서 직접 이동 불가`
      : targetIsHere ? "이동 목표에 도착했습니다 · 「현재 위치 열기」로 사건을 엽니다"
      : !suggestedNode ? "현재 조건으로 목표까지 이어지는 경로가 없습니다." : null
    : null;
  const suggestedCost = suggestedNode ? connectionByTarget.get(suggestedNode.node_id)?.cost : undefined;
  const suggestedRisk = suggestedCost
    ? travelCostText(suggestedCost)
    : null;

  const focusMapNode = (nodeId: string) => {
    const button = Array.from(canvasRef.current?.querySelectorAll<HTMLButtonElement>("[data-map-node-id]") ?? []).find((element) => element.dataset.mapNodeId === nodeId);
    button?.scrollIntoView({ block: "center", inline: "nearest" });
    if (button && !button.disabled) button.focus({ preventScroll: true });
  };

  const selectMapNode = (node: MapNode) => {
    // A second click inside the 180 ms signal cut used to run enterNode twice (double on-enter costs, or an exit
    // reclick that closed the chapter past the one-time warning).
    if (nodeMoveInFlightRef.current) return;
    nodeMoveInFlightRef.current = true;
    const startedAt = performance.now();
    const nodeType = getNodeType(node.node_id);
    playChoiceSelect();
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
  const nodeArtUrl = (nodeId: string): string | null => {
    const counts = new Map<string, number>();
    for (const event of chapter.events) {
      const key = event.node_id === nodeId ? event.presentation?.art_key : null;
      if (key && /^(bg_|p1_ch)/u.test(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const key = [...counts.entries()].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))[0]?.[0];
    return contentLoader.resolveImageUrl(chapter.chapter_id, key ?? null, bgPath);
  };

  const getNodeType = (nodeId: string) => {
    const node = chapter.nodes.find((entry) => entry.node_id === nodeId);
    if (isRestEligibleNode(chapter.chapter_id, node)) return "safehouse";
    const events = chapter.events.filter((event) => event.node_id === nodeId);
    const types = events.map((event) => String(event.event_type).toLowerCase());
    if (types.some((type) => type === "battle" || type === "boss")) return "combat";
    if (types.some((type) => type === "loot" || type === "search" || type === "exploration")) return "search";
    return "story";
  };

  return (
    <main className="screen-container map-screen" style={{ backgroundImage: bgImage ? `linear-gradient(rgba(5,7,8,0.5), rgba(5,7,8,0.82)), url('${bgImage}')` : undefined }}>
      <div className="scanline-overlay" />
      <section className="map-layout" style={{ position: "relative", zIndex: 10 }}>
        <aside className="map-info glass-panel tactical-frame" style={{ border: "none", background: "rgba(5, 7, 8, 0.75)" }}>
          <header>
            <p className="eyebrow" data-text="현장 시야">현장 시야</p>
            <h1 style={{ fontFamily: "var(--heading-font)", textTransform: "none" }}>{currentNode?.name ?? "작전 시작 지점"}</h1>
          </header>
          <div className="map-current-description">
            <p style={{ fontSize: "0.95rem", lineHeight: "1.6", color: "var(--text-main)" }}>{currentNode?.description ?? "진입 가능한 구역을 선택해 다음 작전 목표로 이동합니다."}</p>
          </div>

          <div className="map-meta">
            <div className="status-chip tactical-frame" style={{ width: "100%", background: "rgba(156, 207, 214, 0.05)", justifyContent: "start" }}><span style={{ opacity: 0.5 }}>현재 시간:</span> Day {day} · {timeBlock} · {elapsedHours}시간 경과</div>
            <div className="status-chip tactical-frame" style={{ width: "100%", background: repeatActionsRemaining > 0 ? "rgba(156, 207, 214, 0.08)" : "rgba(227,75,75,0.10)", color: repeatActionsRemaining > 0 ? "var(--text-main)" : "#ffb0a8", justifyContent: "start" }}>추가 탐색: {repeatActionsRemaining}/{chapter.field_action_budget}<span style={{ opacity: 0.7 }}>&nbsp;· 이미 뒤진 곳을 다시 뒤질 수 있는 횟수</span></div>
            {deadline ? <div className="status-chip tactical-frame flicker-anim" style={{ width: "100%", background: "rgba(227,75,75,0.14)", color: "#ffb0a8", justifyContent: "start" }}>기한 임박: {describeDeadline(deadline, elapsedHours, store.chapterEnteredAt)}</div> : null}
            {currentNode && isRestEligibleNode(chapter.chapter_id, currentNode) ? <div className="status-chip tactical-frame" style={{ width: "100%", background: "rgba(156, 207, 214, 0.12)", justifyContent: "start" }}>휴식 가능 구역</div> : null}
            {travelTarget ? <div className="status-chip tactical-frame flicker-anim" data-travel-objective={pendingTravel?.eventId} style={{ width: "100%", background: "rgba(219,176,92,0.16)", color: "var(--gold-color)", justifyContent: "start" }}>이동 목표: {travelTarget.name}</div> : null}
            {canDeferTravel ? <button type="button" className="secondary-action tactical-frame" data-testid="defer-optional-travel" onClick={() => {
              playChoiceSelect();
              store.appendSurvivalLog(`선택 탐색 보류: ${travelTarget?.name ?? pendingTravel?.targetNodeId} 경로는 지도에 남겼다.`);
              store.setPendingTravel(null);
            }}>선택 탐색 건너뛰기</button> : null}
            {lockedKeyEvents.map((entry) => <div key={entry.eventId} className="status-chip tactical-frame" data-locked-key-event={entry.eventId} style={{ width: "100%", background: "rgba(227,75,75,0.12)", color: "#ffb0a8", justifyContent: "start", whiteSpace: "normal" }}>잠긴 사건 · {entry.title} — {entry.reason}</div>)}
            {canReturnToResult ? <button type="button" className="secondary-action tactical-frame" data-testid="return-to-chapter-result" onClick={() => {
              playChoiceSelect();
              store.setScreen("RESULT");
            }}>정산으로 돌아가기</button> : null}
            {chapter.exit_node_ids?.includes(currentNodeId ?? "") ? (lockedKeyEvents.length === 0
              ? <div className="status-chip tactical-frame flicker-anim" data-exit-state="ready" style={{ width: "100%", background: "var(--gold-color)", color: "#000", fontWeight: 900 }}>탈출 경로 준비 완료</div>
              : <div className="status-chip tactical-frame" data-exit-state="held" style={{ width: "100%", background: "rgba(227,75,75,0.14)", color: "#ffb0a8", justifyContent: "start", whiteSpace: "normal" }}>{openableHere ? "탈출 보류 · 핵심 사건이 남았다. 「현재 위치 열기」는 이곳에 남은 사건부터 연다 — 그 뒤 다시 누르면 손실을 안고 탈출한다." : "탈출 보류 · 핵심 사건이 남았다. 「현재 위치 열기」를 누르면 손실을 안고 탈출한다."}</div>) : null}
          </div>


        </aside>

        <div className="map-board glass-panel tactical-frame" style={{ border: "none", background: "rgba(0, 0, 0, 0.3)" }}>
          <header className="map-board-heading">
            <h2>{chapterLabel(chapter.chapter_id)} 지역 지도</h2>
            <p id="map-route-help">밝은 구역 = 이동 · 「현재 위치 열기」 = 이곳의 사건·휴식·추가 탐색 · 출구에서 「탈출 보류」일 때 누르면 남은 일을 버리고 탈출</p>
            <section className="map-primary-action tactical-frame" aria-label="다음 이동 요약">
              <div>
                <p className="eyebrow">다음 행동</p>
                <strong>{travelTarget ? suggestedNode ? `다음 이동 · ${suggestedNode.name}` : targetIsHere ? `도착 · ${travelTarget.name}` : "목표 경로를 확인하세요" : openableHere ? "현재 위치에 남은 사건 · 「현재 위치 열기」" : suggestedNode ? `${suggestedNode.name} 이동 가능` : "밝은 구역을 선택"}</strong>
                {travelTarget ? <small>최종 목표 · {travelTarget.name}{targetNeedsIntermediateStep ? ` · ${suggestedNode!.name} 경유` : ""}</small> : null}
                <small>{travelTarget && !suggestedNode ? targetRouteHint : suggestedRisk ?? `${reachableIds.size}개 경로가 열려 있습니다.`}</small>
              </div>
              <div className="map-primary-action-chips">
                <span className="status-chip tactical-frame">열린 경로 {reachableIds.size}개</span>
                <span className="status-chip tactical-frame" title="이미 뒤진 수색 구역을 장마다 정해진 횟수만큼 다시 뒤질 수 있다. 표시된 구역에서 현재 위치를 다시 누르면 쓴다.">{repeatActionsRemaining > 0 ? `추가 탐색 ${repeatActionsRemaining}회 남음` : "추가 탐색 모두 씀"}</span>
                {deadline ? <span className="status-chip tactical-frame map-primary-deadline">기한 {describeDeadline(deadline, elapsedHours, store.chapterEnteredAt)}</span> : null}
              </div>
            </section>
            {mapNotice ? <p className="map-action-notice status-chip tactical-frame" role="status" aria-live="polite" data-map-action-notice="true">{mapNotice}</p> : null}
            <div className="map-board-tools">
              <button type="button" className="secondary-action tactical-frame" data-map-focus="current" onClick={() => focusMapNode(currentNodeId ?? chapter.entry_node_id)}>{currentNodeId ? "현재 위치 보기" : "시작 위치 보기"}</button>
              {currentNode ? <button type="button" className={`${targetIsHere || (!travelTarget && openableHere) || (chapter.exit_node_ids?.includes(currentNode.node_id) && lockedKeyEvents.length > 0) ? "primary-action" : "secondary-action"} tactical-frame`} data-map-open-current="true" onClick={() => selectMapNode(currentNode)}>{chapter.exit_node_ids?.includes(currentNode.node_id) && lockedKeyEvents.length > 0 && !openableHere ? "손실을 안고 탈출" : "현재 위치 열기"}</button> : null}
              {travelTarget ? <button type="button" className="secondary-action tactical-frame" data-map-focus="target" onClick={() => {
                const focusId = suggestedNode?.node_id ?? travelTarget.node_id;
                focusMapNode(focusId);
                // The button only scrolls; say that the move itself is a tap on the place (first-run walkthrough).
                const focusName = chapter.nodes.find((node) => node.node_id === focusId)?.name;
                if (focusName && focusId !== currentNodeId) setMapNotice(`「${focusName}」 칸을 누르면 그곳으로 이동합니다.`);
              }}>{targetNeedsIntermediateStep ? "다음 이동 위치 보기" : "이동 목표 보기"}</button> : null}
            </div>
          </header>
          <div ref={canvasRef} className="map-canvas" style={{ height: mapLayout.height }} aria-describedby="map-route-help" data-map-auto-focus-node={nextTravelNodeId ?? currentNodeId ?? chapter.entry_node_id}>
          {/* Gamer review 49: on phones the drawing sits at the top at its own aspect; the rest of the tall node field
              now lies on a blurred, darkened stretch of the same image (same file, no extra download) instead of flat black. */}
          {mapImage ? <img className="map-canvas-backdrop" src={mapImage} alt="" aria-hidden="true" /> : null}
          {mapImage ? <img className="map-canvas-raster" src={mapImage} srcSet={mapSrcSet} sizes="(max-width: 640px) calc(100vw - 24px), (max-width: 1199px) calc(100vw - 32px), min(880px, calc(100vw - 332px))" alt="" aria-hidden="true" decoding="async" draggable={false} /> : null}
          <div className="map-canvas-grid" aria-hidden="true" />
          <svg className="map-lines" viewBox={`0 0 ${mapLayout.width} ${mapLayout.height}`} preserveAspectRatio="none" aria-hidden="true">
            {chapter.nodes.flatMap((node) => node.connections.map((connection) => {
              const target = chapter.nodes.find((entry) => entry.node_id === connection.to);
              if (!target) return null;
              const active = node.node_id === currentNodeId || target.node_id === currentNodeId;
              const visited = visitedNodes.includes(node.node_id) && visitedNodes.includes(target.node_id);
              return <line key={`${node.node_id}-${connection.to}`} data-map-from={node.node_id} data-map-to={target.node_id} x1={mapLayout.points[node.node_id].x} y1={mapLayout.points[node.node_id].y} x2={mapLayout.points[target.node_id].x} y2={mapLayout.points[target.node_id].y} style={{ stroke: active ? "var(--accent-color)" : visited ? "rgba(156, 207, 214, 0.4)" : "rgba(255,255,255,0.22)", strokeWidth: active ? 2 : 1.2, strokeDasharray: active ? "none" : "4, 6" }} />;
            }))}
          </svg>

          {chapter.nodes.map((node) => {
            const isCurrent = node.node_id === currentNodeId;
            const isVisited = visitedNodes.includes(node.node_id);
            const isReachable = reachableIds.has(node.node_id);
            const isEntry = !currentNodeId && node.node_id === chapter.entry_node_id;
            const isTravelTarget = travelTarget?.node_id === node.node_id;
            const isEnabled = isCurrent || isReachable || isEntry;
            const blockedConnection = connectionByTarget.get(node.node_id);
            const blockedReason = !isEnabled && blockedConnection?.requires?.length
              ? describeConditions(blockedConnection.requires, (itemId) => contentLoader.getItem(itemId)?.name_ko ?? itemId)
              : null;
            const accessNote = !isEnabled && !blockedReason
              ? isTravelTarget && targetRouteHint ? targetRouteHint : "현재 위치에서 직접 이동 불가"
              : null;
            const nodeType = getNodeType(node.node_id);
            const nodeThumb = nodeArtUrl(node.node_id);
            // Gamer review 30: point at the places an extra search can actually be spent on (a completed repeatable event, budget left).
            const canResearch = repeatActionsRemaining > 0 && chapter.events.some((event) => event.node_id === node.node_id && event.repeatable && store.completedEvents.includes(event.event_id));
            // Gamer review 30/45: a cleared place still costs the same hours to walk to. Say so before the move, but only
            // when every event there is actually finished — a scene that is merely condition-locked may still open later.
            // Gamer review 47/50: boss and extraction are what close a chapter, so the map names the two nodes that
            // hold them — and whether the gate there is open or still waiting on a condition.
            const keyEventsHere = chapter.events.filter((event) => event.node_id === node.node_id
              && ["boss", "extraction"].includes(String(event.event_type ?? "").toLowerCase())
              && !store.completedEvents.includes(event.event_id));
            const keyEventState = keyEventsHere.length === 0 ? null
              : eventRunner.lockedKeyEvents(chapter, node).length > 0 ? "locked" : "open";
            // A safehouse is never "spent": resting there is its own reason to walk back.
            const nodeEvents = chapter.events.filter((event) => event.node_id === node.node_id);
            const nothingLeft = nodeEvents.length > 0 && !canResearch && !isRestEligibleNode(currentChapterId, node)
              && nodeEvents.every((event) => store.completedEvents.includes(event.event_id));
            const moveCost = connectionByTarget.get(node.node_id)?.cost;
            const hoursLeftAfterMove = moveCost && nearestDeadline ? Number((nearestDeadline.hoursLeft - moveCost.time).toFixed(2)) : null;
            const deadlineWarning = hoursLeftAfterMove === null ? null
              // A deadline expires when the clock reaches it (survival.ts), so arriving with 0 hours left is already a miss.
              : hoursLeftAfterMove <= 0 ? { kind: "over", text: `이 이동이면 ${nearestDeadline!.deadline.label} 기한 초과` }
              : hoursLeftAfterMove <= 2 ? { kind: "tight", text: `이동 뒤 기한 ${hoursLeftAfterMove}시간` }
              : null;
            const strandsTarget = Boolean(travelTarget && isReachable && node.node_id !== travelTarget.node_id && node.node_id !== currentNodeId
              && findReachableMapPath(chapter.nodes, node.node_id, travelTarget.node_id, (requires) => checkConditions(requires, store)).length === 0);
            const moveRisk = moveCost ? travelCostText(moveCost) : null;
            return (
              <button key={node.node_id} type="button" data-map-node-id={node.node_id} aria-current={isCurrent ? "location" : undefined} data-travel-target={isTravelTarget ? "true" : undefined} className={`map-node tactical-frame ${isCurrent ? "current" : ""} ${isVisited ? "visited" : ""} ${isEnabled ? "reachable" : ""} ${isTravelTarget ? "travel-target" : ""} ${nodeType}`} title={blockedReason ? `필요 조건: ${blockedReason}` : accessNote ? `${node.name}, ${accessNote}` : node.name} aria-label={[blockedReason ? `${node.name}, 잠긴 경로, 필요 조건: ${blockedReason}` : accessNote ? `${node.name}, ${accessNote}` : moveRisk ? `${node.name}, ${moveRisk}` : node.name, deadlineWarning?.text, strandsTarget ? "이 길로 가면 이동 목표로 돌아올 수 없음" : null, isRestEligibleNode(currentChapterId, node) ? "은신처" : null, nothingLeft ? "남은 일 없음" : null].filter(Boolean).join(", ")} style={{ left: mapLayout.points[node.node_id].x, top: mapLayout.points[node.node_id].y, background: isCurrent ? "var(--accent-color)" : isTravelTarget ? "rgba(219,176,92,0.24)" : isEnabled ? "rgba(156, 207, 214, 0.2)" : "rgba(5, 7, 8, 0.85)", borderColor: isCurrent ? "var(--accent-color)" : isTravelTarget ? "var(--gold-color)" : isEnabled ? "rgba(156, 207, 214, 0.5)" : "rgba(255, 255, 255, 0.15)", color: isCurrent ? "#08262a" : "inherit", boxShadow: isCurrent ? "0 0 20px var(--accent-glow)" : isTravelTarget ? "0 0 18px rgba(219,176,92,0.28)" : isEnabled ? "0 0 10px rgba(156, 207, 214, 0.1)" : "none", width: mapLayout.nodeWidth }} onClick={() => { if (isEnabled) selectMapNode(node); }} disabled={!isEnabled}>
                {nodeThumb ? <img className="map-node-thumb" src={nodeThumb} alt="" aria-hidden="true" loading="lazy" decoding="async" /> : null}
                <div className="map-node-icon" aria-hidden="true" />
                <span className="map-node-name">{node.name}</span>
                {isCurrent ? <small className="map-node-state">현재 위치</small> : isTravelTarget ? <small className="map-node-state">이동 목표</small> : null}
                {nodeType === "safehouse" ? <small className="map-node-safehouse-label">은신처</small> : null}
                {canResearch ? <small className="map-node-research" data-map-node-research="true">한 번 더 뒤질 수 있음</small> : null}
                {isEnabled && !isCurrent && nothingLeft ? <small className="map-node-spent" data-map-node-spent="true">남은 일 없음</small> : null}
                {keyEventState ? <small className="map-node-key" data-map-node-key={keyEventState}>{keyEventState === "open" ? "핵심 사건" : "핵심 사건 · 잠김"}</small> : null}
                {isReachable && moveRisk ? <small>{moveRisk}</small> : null}
                {strandsTarget ? <small className="map-node-deadline-warning" data-map-node-strands-target="true">이 길로 가면 이동 목표로 돌아올 수 없음</small> : null}
                {isReachable && deadlineWarning ? <small className="map-node-deadline-warning" data-map-node-deadline={deadlineWarning.kind}>{deadlineWarning.text}</small> : null}
                {blockedReason ? <small>필요: {blockedReason}</small> : null}
                {isTravelTarget && accessNote ? <small>{accessNote}</small> : null}
              </button>
            );
          })}
          </div>
        </div>
      </section>
    </main>
  );
};
