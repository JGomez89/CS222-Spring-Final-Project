export const LANE_WIDTH = 28;
export const ROW_HEIGHT = 40;
export const NODE_RADIUS = 5;
export const GRAPH_PADDING = 16;

/**
 * @param {import('./types.js').RefinementNode | null | undefined} rootNode
 * @returns {{
 *   nodes: Array<{ nodeId: string, x: number, y: number, lane: number, depth: number, node: import('./types.js').RefinementNode }>,
 *   edges: Array<{ fromId: string, toId: string, abandoned: boolean }>,
 *   width: number,
 *   height: number,
 *   maxLane: number,
 *   maxDepth: number
 * }}
 */
export function computeBranchGraphLayout(rootNode) {
  if (!rootNode) {
    return { nodes: [], edges: [], width: 0, height: 0, maxLane: 0, maxDepth: 0 };
  }

  /** @type {Array<{ nodeId: string, x: number, y: number, lane: number, depth: number, node: import('./types.js').RefinementNode }>} */
  const nodes = [];
  /** @type {Array<{ fromId: string, toId: string, abandoned: boolean }>} */
  const edges = [];
  let nextLane = 1;
  let maxLane = 0;
  let maxDepth = 0;

  function getChildren(node) {
    if (!node.childNodes?.size) return [];
    return Array.from(node.childNodes.values());
  }

  /**
   * @param {import('./types.js').RefinementNode} node
   * @param {number} depth
   * @param {number} lane
   */
  function walk(node, depth, lane) {
    maxLane = Math.max(maxLane, lane);
    maxDepth = Math.max(maxDepth, depth);

    const x = GRAPH_PADDING + lane * LANE_WIDTH;
    const y = GRAPH_PADDING + depth * ROW_HEIGHT;

    nodes.push({ nodeId: node.nodeId, x, y, lane, depth, node });

    const children = getChildren(node);
    children.forEach((child, index) => {
      const childLane = index === 0 ? lane : nextLane++;
      const abandoned = Boolean(child.isAbandoned || node.isAbandoned);
      edges.push({ fromId: node.nodeId, toId: child.nodeId, abandoned });
      walk(child, depth + 1, childLane);
    });
  }

  walk(rootNode, 0, 0);

  const width = GRAPH_PADDING * 2 + (maxLane + 1) * LANE_WIDTH;
  const height = GRAPH_PADDING * 2 + (maxDepth + 1) * ROW_HEIGHT;

  return { nodes, edges, width, height, maxLane, maxDepth };
}

/**
 * Orthogonal edge path from parent to child (Git-style, no merges).
 * @param {{ x: number, y: number, lane: number }} parent
 * @param {{ x: number, y: number, lane: number }} child
 * @param {number} [nodeRadius]
 */
export function buildEdgePath(parent, child, nodeRadius = NODE_RADIUS) {
  const px = parent.x;
  const py = parent.y + nodeRadius;
  const cx = child.x;
  const cy = child.y - nodeRadius;

  if (parent.lane === child.lane) {
    return `M ${px} ${py} L ${cx} ${cy}`;
  }

  const midY = (parent.y + child.y) / 2;
  return `M ${px} ${py} L ${px} ${midY} L ${cx} ${midY} L ${cx} ${cy}`;
}
