import type { UpgradeDef } from '../../engine/types';

export const NODE_W = 152;
export const NODE_H = 52;
export const COL_GAP = 28;
export const LANE_H = 72;
export const GUTTER = 104;
export const PAD = 12;

export interface NodePos {
  id: string;
  lane: number;
  col: number;
  x: number;
  y: number;
}

export interface ResearchLayout {
  nodes: Record<string, NodePos>;
  edges: { from: string; to: string }[];
  width: number;
  height: number;
}

/**
 * Lanes run left to right, one per branch. A node sits to the right of everything it requires
 * and of earlier nodes in its own lane, so every edge points rightward.
 */
export function layoutResearch(upgrades: UpgradeDef[], branches: { id: string }[]): ResearchLayout {
  const byId = new Map(upgrades.map((u) => [u.id, u]));
  const depthMemo = new Map<string, number>();
  const depth = (id: string, trail: Set<string> = new Set()): number => {
    const known = depthMemo.get(id);
    if (known !== undefined) return known;
    if (trail.has(id)) return 0; // a cycle in content: break it rather than hang
    trail.add(id);
    const reqs = (byId.get(id)?.requires ?? []).filter((r) => byId.has(r));
    const d = reqs.length === 0 ? 0 : 1 + Math.max(...reqs.map((r) => depth(r, trail)));
    trail.delete(id);
    depthMemo.set(id, d);
    return d;
  };

  const laneOf = new Map(branches.map((b, i) => [b.id, i]));
  const ordered = [...upgrades].sort((a, b) => depth(a.id) - depth(b.id) || a.n - b.n);
  const lastCol = new Map<number, number>();
  const nodes: Record<string, NodePos> = {};
  const edges: { from: string; to: string }[] = [];
  let maxCol = 0;

  for (const u of ordered) {
    const lane = laneOf.get(u.branch) ?? branches.length;
    let col = (lastCol.get(lane) ?? -1) + 1;
    for (const r of u.requires ?? []) {
      const parent = nodes[r];
      if (!parent) continue;
      col = Math.max(col, parent.col + 1);
      edges.push({ from: r, to: u.id });
    }
    lastCol.set(lane, col);
    maxCol = Math.max(maxCol, col);
    nodes[u.id] = {
      id: u.id,
      lane,
      col,
      x: GUTTER + col * (NODE_W + COL_GAP),
      y: PAD + lane * LANE_H + (LANE_H - NODE_H) / 2,
    };
  }

  return {
    nodes,
    edges,
    width: GUTTER + (maxCol + 1) * (NODE_W + COL_GAP) + PAD,
    height: PAD * 2 + branches.length * LANE_H,
  };
}
