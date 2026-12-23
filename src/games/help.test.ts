import { describe, expect, it } from 'vitest';
import { clipsPack } from './clips/pack';
import { GOAL_HELP as CLIPS_GOALS, PANEL_HELP as CLIPS_PANELS } from './clips/help';
import { verdantPack } from './verdant/pack';
import { GOAL_HELP as VERDANT_GOALS, PANEL_HELP as VERDANT_PANELS } from './verdant/help';

describe.each([
  ['clips', clipsPack, CLIPS_PANELS, CLIPS_GOALS],
  ['verdant', verdantPack, VERDANT_PANELS, VERDANT_GOALS],
])('%s directions', (_, pack, panels, goals) => {
  it('gives every panel directions, and has none left over', () => {
    for (const panel of pack.panels) expect(panel.help?.length, panel.id).toBeGreaterThan(0);
    expect(Object.keys(panels).sort()).toEqual(pack.panels.map((p) => p.id).sort());
  });

  it('says how to reach every goal', () => {
    expect(Object.keys(goals).length).toBeGreaterThan(5);
    for (const text of Object.values(goals)) expect(text.length).toBeGreaterThan(20);
  });
});
