type MapNode = { node_id: string; coordinates: { x: number; y: number } };
type MapPoint = { x: number; y: number; height: number };

/** A schematic map: keep authored horizontal/vertical ordering while separating readable cards. */
export function layoutChapterMap(
  nodes: readonly MapNode[],
  measuredWidth: number,
  heights: Readonly<Record<string, number>> = {},
) {
  const width = Math.max(1, Number.isFinite(measuredWidth) ? measuredWidth : 1);
  const padding = Math.min(14, width / 4);
  const gap = 18;
  // r147: phones used 128px cards, which left 106px for the lock sentence (up to 8 lines). 148px, the width every wider screen already uses,
  // takes 111/78/130/56px off the CH02-CH05 canvases at 375 and cuts fewer lock sentences.
  const nodeWidth = Math.min(width - padding * 2, 148);
  const points: Record<string, MapPoint> = {};
  if (!nodes.length) return { width, height: 440, nodeWidth, points };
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
    const x = padding + nodeWidth / 2 + (maxX === minX ? 0.5 : (node.coordinates.x - minX) / (maxX - minX)) * usableWidth;
    let y = padding + height / 2 + (maxY === minY ? 0 : (node.coordinates.y - minY) / (maxY - minY)) * 360;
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
