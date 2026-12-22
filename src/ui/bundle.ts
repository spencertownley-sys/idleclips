import type { ComponentType } from 'react';
import type { GamePack } from '../engine/types';
import type { Score } from './audio/types';
import type { SceneFactory } from './scene/types';

export interface IconProps {
  size?: number;
  className?: string;
}

/** Everything the UI shell needs to run one game. Built in `src/games/<id>` and passed in. */
export interface GameBundle {
  pack: GamePack;
  /** Icon set, keyed by `ResourceDef.icon` and other pack-chosen keys. */
  icons: Record<string, ComponentType<IconProps>>;
  /** Story event illustrations, keyed by `StoryEventDef.art`. */
  art: Record<string, ComponentType>;
  /** Scene renderers, keyed by `ActDef.scene`. */
  scenes: Record<string, SceneFactory>;
  /** Pack-specific widgets, keyed by a `custom` widget's key. */
  custom?: Record<string, ComponentType>;
  /** Text-only versions of `custom` widgets (and `topbar`) for the classic view. */
  classic?: Record<string, ComponentType>;
  /** Music for each act. */
  score?: Score;
  /** Extra debug-panel jumps, e.g. "to act 2". */
  debugJumps?: { label: string; op: string }[];
}
