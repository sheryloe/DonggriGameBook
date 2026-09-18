import React, { useEffect } from "react";
import { useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import { eventRunner } from "../engine/eventRunner";
import { playChoiceSelect } from "../utils/audio";
import { startPart1Bgm } from "../utils/bgm";
import { applyFrameTone, runFrameCue, SIGNAL_CUT_MS } from "../utils/frameFx";
import { describeDeadline, getDeadlineUrgency, isRestEligibleNode } from "../utils/survival";
import { markInteraction } from "../utils/telemetry";
import { checkConditions, describeConditions } from "../engine/conditions";

const CH_BG: Record<string, string> = {
  CH01: "/generated/images/bg_ch01_yeouido_ash_secondary.webp",
  CH02: "/generated/images/bg_ch02_flooded_market_secondary.webp",
  CH03: "/generated/images/bg_ch03_jamsil_vertical_secondary.webp",
  CH04: "/generated/images/bg_ch04_munjeong_logistics_secondary.webp",
  CH05: "/generated/images/bg_ch05_pangyo_server_secondary.webp",
};

export const ChapterMapScreen: React.FC = () => {
  const store = useGameStore();
  const { currentChapterId, currentNodeId, visitedNodes, day, timeBlock, elapsedHours, fieldActionBudget } = store;
  const chapter = contentLoader.getChapter(currentChapterId ?? "");

  useEffect(() => {
    applyFrameTone(currentChapterId);
    void startPart1Bgm({ chapterId: currentChapterId, screen: "map" });
  }, [currentChapterId]);

  if (!chapter) {
    return <main className="screen-container screen-center"><p className="muted-copy glitch-text" data-text="지도 자료가 손상되었습니다.">지도 자료가 손상되었습니다.</p></main>;
  }

  const currentNode = chapter.nodes.find((node) => node.node_id === currentNodeId);
  const connectionByTarget = new Map((currentNode?.connections ?? []).map((connection) => [connection.to, connection]));
  const reachableIds = new Set<string>(
    (currentNode?.connections ?? [])
      .filter((connection) => checkConditions(connection.requires, store))
      .map((connection) => connection.to),
  );
  if (!currentNodeId) reachableIds.add(chapter.entry_node_id);
  const bgImage = CH_BG[chapter.chapter_id];
  const deadline = getDeadlineUrgency(store);
  const repeatActionsRemaining = Math.min(chapter.field_action_budget, Math.max(0, Math.floor(Number(fieldActionBudget) || 0)));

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
    <main className="screen-container map-screen" style={{ backgroundImage: bgImage ? `linear-gradient(rgba(5,7,8,0.85), rgba(5,7,8,0.95)), url('${bgImage}')` : undefined }}>
      <div className="scanline-overlay" />
      <section className="map-layout" style={{ position: "relative", zIndex: 10 }}>
        <aside className="map-info glass-panel tactical-frame" style={{ border: "none", background: "rgba(5, 7, 8, 0.75)" }}>
          <header>
            <p className="eyebrow" data-text="현장 시야">현장 시야</p>
            <h1 style={{ fontFamily: "var(--heading-font)", textTransform: "none" }}>{currentNode?.name ?? "작전 시작 지점"}</h1>
          </header>
          <div style={{ marginTop: "12px", borderTop: "1px solid rgba(156,207,214,0.1)", paddingTop: "16px" }}>
            <p style={{ fontSize: "0.95rem", lineHeight: "1.6", color: "var(--text-main)" }}>{currentNode?.description ?? "진입 가능한 구역을 선택해 다음 작전 목표로 이동합니다."}</p>
          </div>

          <div className="map-meta" style={{ marginTop: "24px", display: "grid", gap: "8px" }}>
            <div className="status-chip tactical-frame" style={{ width: "100%", background: "rgba(156, 207, 214, 0.05)", justifyContent: "start" }}><span style={{ opacity: 0.5 }}>좌표:</span> {currentNode ? `X:${currentNode.coordinates.x} Y:${currentNode.coordinates.y}` : "미확인"}</div>
            <div className="status-chip tactical-frame" style={{ width: "100%", background: "rgba(156, 207, 214, 0.05)", justifyContent: "start" }}><span style={{ opacity: 0.5 }}>현재 시간:</span> Day {day} · {timeBlock} · {elapsedHours}시간 경과</div>
            <div className="status-chip tactical-frame" style={{ width: "100%", background: repeatActionsRemaining > 0 ? "rgba(156, 207, 214, 0.08)" : "rgba(227,75,75,0.10)", color: repeatActionsRemaining > 0 ? "var(--text-main)" : "#ffb0a8", justifyContent: "start" }}>추가 탐색: {repeatActionsRemaining}/{chapter.field_action_budget}</div>
            {deadline ? <div className="status-chip tactical-frame flicker-anim" style={{ width: "100%", background: "rgba(227,75,75,0.14)", color: "#ffb0a8", justifyContent: "start" }}>기한 임박: {describeDeadline(deadline, elapsedHours, store.chapterEnteredAt)}</div> : null}
            {currentNode && isRestEligibleNode(chapter.chapter_id, currentNode) ? <div className="status-chip tactical-frame" style={{ width: "100%", background: "rgba(156, 207, 214, 0.12)", justifyContent: "start" }}>휴식 가능 구역</div> : null}
            {chapter.exit_node_ids?.includes(currentNodeId ?? "") ? <div className="status-chip tactical-frame flicker-anim" style={{ width: "100%", background: "var(--gold-color)", color: "#000", fontWeight: 900 }}>탈출 경로 준비 완료</div> : null}
          </div>

          <div style={{ marginTop: "auto", paddingTop: "24px", fontSize: "0.7rem", fontFamily: "var(--mono-family)", opacity: 0.5 }}>
            <div>지도 배율 0.84</div>
            <div>신호 강도 92%</div>
          </div>
        </aside>

        <div className="map-board glass-panel tactical-frame" style={{ border: "none", background: "rgba(0, 0, 0, 0.3)" }}>
          <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(rgba(156, 207, 214, 0.05) 1px, transparent 1px)", backgroundSize: "40px 40px", pointerEvents: "none" }} />
          <svg className="map-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style={{ opacity: 0.6 }}>
            {chapter.nodes.flatMap((node) => node.connections.map((connection) => {
              const target = chapter.nodes.find((entry) => entry.node_id === connection.to);
              if (!target) return null;
              const active = node.node_id === currentNodeId || target.node_id === currentNodeId;
              const visited = visitedNodes.includes(node.node_id) && visitedNodes.includes(target.node_id);
              return <line key={`${node.node_id}-${connection.to}`} x1={node.coordinates.x} y1={node.coordinates.y} x2={target.coordinates.x} y2={target.coordinates.y} style={{ stroke: active ? "var(--accent-color)" : visited ? "rgba(156, 207, 214, 0.4)" : "rgba(255,255,255,0.08)", strokeWidth: active ? 0.8 : 0.4, strokeDasharray: active ? "none" : "1, 2" }} />;
            }))}
          </svg>

          {chapter.nodes.map((node) => {
            const isCurrent = node.node_id === currentNodeId;
            const isVisited = visitedNodes.includes(node.node_id);
            const isReachable = reachableIds.has(node.node_id);
            const isEntry = !currentNodeId && node.node_id === chapter.entry_node_id;
            const isEnabled = isCurrent || isReachable || isEntry;
            const blockedConnection = connectionByTarget.get(node.node_id);
            const blockedReason = !isEnabled && blockedConnection?.requires?.length
              ? describeConditions(blockedConnection.requires, (itemId) => contentLoader.getItem(itemId)?.name_ko ?? itemId)
              : null;
            const nodeType = getNodeType(node.node_id);
            const moveCost = connectionByTarget.get(node.node_id)?.cost;
            const moveRisk = moveCost ? `이동 ${moveCost.time}시간 · 소리 ${moveCost.noise >= 0 ? "+" : ""}${moveCost.noise} · 오염 ${moveCost.contamination >= 0 ? "+" : ""}${moveCost.contamination}` : null;
            return (
              <button key={node.node_id} type="button" className={`map-node tactical-frame ${isCurrent ? "current" : ""} ${isVisited ? "visited" : ""} ${isEnabled ? "reachable" : ""} ${nodeType}`} title={blockedReason ? `필요 조건: ${blockedReason}` : node.name} aria-label={blockedReason ? `${node.name}, 잠긴 경로, 필요 조건: ${blockedReason}` : moveRisk ? `${node.name}, ${moveRisk}` : node.name} style={{ left: `clamp(56px, ${node.coordinates.x}%, calc(100% - 56px))`, top: `clamp(40px, ${node.coordinates.y}%, calc(100% - 40px))`, background: isCurrent ? "var(--accent-color)" : isEnabled ? "rgba(156, 207, 214, 0.2)" : "rgba(5, 7, 8, 0.85)", borderColor: isCurrent ? "var(--accent-color)" : isEnabled ? "rgba(156, 207, 214, 0.5)" : "rgba(255, 255, 255, 0.15)", color: isCurrent ? "#08262a" : "inherit", boxShadow: isCurrent ? "0 0 20px var(--accent-glow)" : isEnabled ? "0 0 10px rgba(156, 207, 214, 0.1)" : "none", width: "clamp(72px, 18vw, 100px)", minHeight: "56px", padding: "8px" }} onClick={() => {
                if (!isEnabled) return;
                const startedAt = performance.now();
                playChoiceSelect();
                runFrameCue("map-ripple", currentChapterId);
                document.body.classList.add("signal-transition");
                window.setTimeout(() => {
                  document.body.classList.remove("signal-transition");
                  eventRunner.enterNode(node.node_id);
                  markInteraction("map_node_select", startedAt, {
                    chapterId: currentChapterId,
                    nodeId: node.node_id,
                    nodeType,
                    transitionMs: SIGNAL_CUT_MS,
                  });
                }, SIGNAL_CUT_MS);
              }} disabled={!isEnabled}>
                <div className="map-node-icon" />
                <span style={{ fontFamily: "var(--mono-family)", fontSize: "clamp(0.55rem, 1.8vw, 0.68rem)", fontWeight: 900, textTransform: "none", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{node.name}</span>
                {nodeType === "safehouse" ? <small style={{ display: "block", opacity: 0.7 }}>은신처</small> : null}
                {isReachable && moveRisk ? <small style={{ display: "block", opacity: 0.78, fontSize: "0.52rem", lineHeight: 1.15, marginTop: "2px" }}>{moveRisk}</small> : null}
                {blockedReason ? <small style={{ display: "block", opacity: 0.72, fontSize: "0.55rem", lineHeight: 1.15, marginTop: "2px" }}>필요: {blockedReason}</small> : null}
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
};
