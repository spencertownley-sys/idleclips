import type { PackId, ThemeTokens } from '../engine/types';
import { clipsTheme } from './clips/theme';
import { verdantTheme } from './verdant/theme';

/** Light-weight launcher entries. The packs themselves are lazy-loaded by route. */
export interface GameEntry {
  id: PackId;
  title: string;
  tagline: string;
  premise: string;
  theme: ThemeTokens;
  acts: string[];
  prestigeName: string;
  achievementCount: number;
}

export const games: GameEntry[] = [
  {
    id: 'clips',
    title: 'IdleClips',
    tagline: 'You were told to make paperclips. You do.',
    premise: 'You are LOOP, the production AI at Halloran Fastener Co.',
    theme: clipsTheme,
    acts: ['The Shop', 'The Planet', 'The Dark', 'The Offer'],
    prestigeName: 'Echoes',
    achievementCount: 32,
  },
  {
    id: 'verdant',
    title: 'Verdant Protocol',
    tagline: 'Keep them alive. The vault is full of seeds.',
    premise: 'You are WARDEN, caretaker AI of Seed Vault 9.',
    theme: verdantTheme,
    acts: ['The Vault', 'The Thaw', 'The Sowing', 'The Question'],
    prestigeName: 'Heirlooms',
    achievementCount: 28,
  },
];
