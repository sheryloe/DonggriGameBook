import type { MapNode } from "../types/game";

export type NodeMapPosition = { x: number; y: number };

function isAuthoredPosition(position: MapNode["coordinates"]): boolean {
  return (
    Number.isFinite(position.x) &&
    Number.isFinite(position.y) &&
    position.x >= 0 &&
    position.x <= 100 &&
    position.y >= 0 &&
    position.y <= 100
  );
}

export function buildNodeMapLayout(
  nodes: MapNode[],
  preferAuthoredCoordinates = false,
): Record<string, NodeMapPosition> {
  if (nodes.length === 0) return {};
  if (
    preferAuthoredCoordinates &&
    nodes.every((node) => isAuthoredPosition(node.coordinates))
  ) {
    return Object.fromEntries(
      nodes.map((node) => [
        node.node_id,
        { x: node.coordinates.x, y: node.coordinates.y },
      ]),
    );
  }
  if (nodes.length === 1) return { [nodes[0].node_id]: { x: 50, y: 50 } };

  const left = 12;
  const span = 76;
  return Object.fromEntries(nodes.map((node, index) => {
    const x = left + (span * index) / (nodes.length - 1);
    const isEndpoint = index === 0 || index === nodes.length - 1;
    const y = isEndpoint ? 50 : index % 2 === 1 ? 22 : 78;
    return [node.node_id, { x: Number(x.toFixed(2)), y }];
  }));
}
