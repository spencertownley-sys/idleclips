import { describe, expect, it } from 'vitest';
import { directives } from './directives';
import { clipsPack } from './pack';
import { actArt, directiveArt } from './pictures';

describe('pictures', () => {
  it('has one for every Directive and no strays', () => {
    const ids = directives.flatMap((d) => d.options.map((o) => o.id));
    expect(Object.keys(directiveArt).sort()).toEqual([...ids].sort());
  });

  it('has one for every act after the first', () => {
    const acts = clipsPack.acts.map((a) => a.id).filter((id) => id > 1);
    expect(Object.keys(actArt).map(Number)).toEqual(acts);
  });
});
