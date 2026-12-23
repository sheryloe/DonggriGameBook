type MapNode = { node_id: string; coordinates: { x: number; y: number } };
type MapPoint = { x: number; y: number; height: number };

/** A schematic map: keep authored horizontal/vertical ordering while separating readable cards. */
export function layoutChapterMap(
  nodes: readonly MapNode[],
  measuredWidth: number,
  heights: Readonly<Record<string, number>> = {},
  // r234 (rubric 25/33): the authored top-to-bottom spread of the cards (360px). A board that shows only the player's place and the places open from here (the folded phone board) passes 0: the cards keep their authored
  // order and stack with the usual 12px gap instead of standing up to 175px apart, so the open places sit in the first window beside the player's own place at 320.
  // r275: `stack` = the board has one way on. Its cards take the whole width, in this order from the top, and the board is only as tall as they are.
  options: { ySpread?: number; stack?: readonly string[] } = {},
) {
  const ySpread = options.ySpread ?? 360;
  const width = Math.max(1, Number.isFinite(measuredWidth) ? measuredWidth : 1);
  const padding = Math.min(14, width / 4);
  // r163: 12px between cards (was 18) - with two columns the phone canvas is 6px shorter per row; the cards' own borders and the 2-column offset keep them apart.
  const gap = 12;
  // r147: phones used 128px cards, which left 106px for the lock sentence (up to 8 lines). 148px, the width every wider screen already uses,
  // takes 111/78/130/56px off the CH02-CH05 canvases at 375 and cuts fewer lock sentences.
  const nodeWidth = Math.min(width - padding * 2, 148);
  const points: Record<string, MapPoint> = {};
  if (!nodes.length) return { width, height: 440, nodeWidth, points };
  if (options.stack && options.stack.length === nodes.length) {
    let top = padding;
    for (const id of options.stack) {
      const height = heights[id] ?? 112;
      points[id] = { x: width / 2, y: top + height / 2, height };
      top += height + 22;
    }
    return { width, height: top - 22 + padding, nodeWidth: width - padding * 2, points };
  }
  const minX = Math.min(...nodes.map((node) => node.coordinates.x));
  const maxX = Math.max(...nodes.map((node) => node.coordinates.x));
  const minY = Math.min(...nodes.map((node) => node.coordinates.y));
  const maxY = Math.max(...nodes.map((node) => node.coordinates.y));
  const usableWidth = Math.max(0, width - nodeWidth - padding * 2);
  const placed: MapPoint[] = [];
  // Sort a copy: chapter data order and movement semantics remain untouched.
  const ordered = [...nodes].sort((a, b) =>
    a.coordinates.y - b.coordinates.y || a.coordinates.x - b.coordinates.x || a.node_id.localeCompare(b.node_id),
  );
  for (const node of ordered) {
    const height = heights[node.node_id] ?? 112;
    const rawX = padding + nodeWidth / 2 + (maxX === minX ? 0.5 : (node.coordinates.x - minX) / (maxX - minX)) * usableWidth;
    // r163 (rescore r159 rows 49 / 64): the authored x spread was only 175px wide on a phone, so cards that were less than a card apart stacked into one
    // column (canvas 1,233-1,411px at 375). When two cards fit side by side, each card goes to the nearer of two columns; the authored top-to-bottom
    // order is untouched and the collision rule below still stacks cards that share a column.
    const leftX = padding + nodeWidth / 2;
    const x = usableWidth >= nodeWidth + gap ? (rawX < leftX + usableWidth / 2 ? leftX : leftX + usableWidth) : rawX;
    let y = padding + height / 2 + (maxY === minY ? 0 : (node.coordinates.y - minY) / (maxY - minY)) * ySpread;
    for (const previous of placed) {
      y = Math.max(y, previous.y);
      if (Math.abs(x - previous.x) < nodeWidth + gap) {
        y = Math.max(y, previous.y + (previous.height + height) / 2 + gap);
      }
    }
    const point = { x, y, height };
    points[node.node_id] = point;
    placed.push(point);
  }
  return {
    width,
    height: Math.max(440, ...placed.map((point) => point.y + point.height / 2 + padding)),
    nodeWidth,
    points,
  };
}


type RouteNode = { node_id: string; connections: readonly { to: string; requires?: string[] }[] };

/** Directed, currently passable steps; arrival effects and future unlocks are not predicted. */
export function findReachableMapPath(
  nodes: readonly RouteNode[],
  fromNodeId: string | null,
  targetNodeId: string,
  canPass: (requires: string[] | undefined) => boolean,
): string[] {
  const byId = new Map(nodes.map((node) => [node.node_id, node]));
  if (!fromNodeId || !byId.has(fromNodeId) || !byId.has(targetNodeId)) return [];
  const queue = [[fromNodeId]];
  const seen = new Set([fromNodeId]);
  for (let index = 0; index < queue.length; index += 1) {
    const route = queue[index];
    const nodeId = route[route.length - 1];
    if (nodeId === targetNodeId) return route;
    for (const connection of byId.get(nodeId)?.connections ?? []) {
      if (!byId.has(connection.to) || seen.has(connection.to) || !canPass(connection.requires)) continue;
      seen.add(connection.to);
      queue.push([...route, connection.to]);
    }
  }
  return [];
}

type TimedRouteNode = { node_id: string; connections: readonly { to: string; requires?: string[]; cost?: { time?: number } }[] };

/** The least travel time (hours, the connections' own cost.time) from one place to another over roads that are open now; null when none. */
export function fastestMapRouteHours(
  nodes: readonly TimedRouteNode[],
  fromNodeId: string | null,
  targetNodeId: string,
  canPass: (requires: string[] | undefined) => boolean,
): number | null {
  const byId = new Map(nodes.map((node) => [node.node_id, node]));
  if (!fromNodeId || !byId.has(fromNodeId) || !byId.has(targetNodeId)) return null;
  const best = new Map<string, number>([[fromNodeId, 0]]);
  const open = new Set<string>([fromNodeId]);
  while (open.size > 0) {
    let current: string | null = null;
    for (const nodeId of open) if (current === null || (best.get(nodeId) ?? Infinity) < (best.get(current) ?? Infinity)) current = nodeId;
    open.delete(current!);
    const spent = best.get(current!) ?? 0;
    if (current === targetNodeId) return spent;
    for (const connection of byId.get(current!)?.connections ?? []) {
      if (!byId.has(connection.to) || !canPass(connection.requires)) continue;
      const total = spent + Math.max(0, Number(connection.cost?.time ?? 0));
      if (total < (best.get(connection.to) ?? Infinity)) { best.set(connection.to, total); open.add(connection.to); }
    }
  }
  return null;
}
