import { SAVE_VERSION } from '../state';
import type { SaveFile } from '../types';

/**
 * `migrations[v]` turns a version `v` save into a version `v + 1` save. Each is a pure function
 * from old JSON to new JSON. Never delete one.
 */
export const migrations: Record<number, (save: SaveFile) => SaveFile> = {
  // Version 0 was the pre-release shape: no `eventsSeen` map and no per-module `systems`.
  0: (save) => ({
    ...save,
    version: 1,
    state: {
      ...save.state,
      version: 1,
      eventsSeen: save.state.eventsSeen ?? {},
      systems: save.state.systems ?? {},
    },
  }),
};

export function migrate(save: SaveFile, target = SAVE_VERSION): SaveFile {
  let current = save;
  while (current.version < target) {
    const step = migrations[current.version];
    if (!step) throw new Error(`No migration from save version ${current.version}`);
    current = step(current);
  }
  return current;
}
