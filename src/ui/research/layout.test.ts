import { describe, expect, it } from 'vitest';
import type { UpgradeDef } from '../../engine/types';
import { layoutResearch } from './layout';

const node = (n: number, id: string, branch: string, requires?: string[]): UpgradeDef => ({
  id,
  n,
  name: id,
  description: '',
  branch,
  requires,
  visible: () => true,
  cost: () => [],
  apply: () => undefined,
});

describe('layoutResearch', () => {
  const branches = [{ id: 'a' }, { id: 'b' }];
  const defs = [
    node(1, 'a1', 'a'),
    node(2, 'a2', 'a', ['a1']),
    node(3, 'a3', 'a', ['b2']),
    node(4, 'b1', 'b'),
    node(5, 'b2', 'b', ['b1', 'a2']),
    node(6, 'a4', 'a'),
  ];
  const layout = layoutResearch(defs, branches);

  it('puts each branch in its own lane', () => {
    expect(layout.nodes.a1.lane).toBe(0);
    expect(layout.nodes.b1.lane).toBe(1);
    expect(layout.nodes.a1.y).toBeLessThan(layout.nodes.b1.y);
  });

  it('places every node to the right of what it requires', () => {
    for (const e of layout.edges) {
      expect(layout.nodes[e.to].col).toBeGreaterThan(layout.nodes[e.from].col);
    }
    expect(layout.edges).toHaveLength(4);
  });

  it('never stacks two nodes in one cell', () => {
    const cells = Object.values(layout.nodes).map((p) => `${p.lane}:${p.col}`);
    expect(new Set(cells).size).toBe(cells.length);
  });

  it('survives a cycle in content', () => {
    const cyclic = [node(1, 'x', 'a', ['y']), node(2, 'y', 'a', ['x'])];
    expect(() => layoutResearch(cyclic, branches)).not.toThrow();
  });
});
