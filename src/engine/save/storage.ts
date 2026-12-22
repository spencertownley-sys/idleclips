import { emptyMeta, META_VERSION } from '../state';
import type { MetaState, PackId, SaveFile, Settings, StorageLike } from '../types';

export const SETTINGS_KEY = 'idleclips.settings.v1';
export const META_KEY = 'idleclips.meta.v1';

export function saveKey(packId: PackId): string {
  return `idleclips.save.${packId}.v1`;
}

/** The browser's localStorage, or undefined where it is missing or blocked. */
export function browserStorage(): StorageLike | undefined {
  try {
    const g = globalThis as { localStorage?: StorageLike };
    return g.localStorage;
  } catch {
    return undefined;
  }
}

/** An in-memory stand-in, for tests and private windows. */
export function memoryStorage(): StorageLike & { dump(): Record<string, string> } {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
    removeItem: (k) => {
      data.delete(k);
    },
    dump: () => Object.fromEntries(data),
  };
}

function readJson(storage: StorageLike | undefined, key: string): unknown {
  if (!storage) return null;
  try {
    const text = storage.getItem(key);
    return text ? (JSON.parse(text) as unknown) : null;
  } catch {
    return null;
  }
}

function writeJson(storage: StorageLike | undefined, key: string, value: unknown): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** The raw stored save object (unvalidated), or null. */
export function readSave(storage: StorageLike | undefined, packId: PackId): unknown {
  return readJson(storage, saveKey(packId));
}

export function writeSave(storage: StorageLike | undefined, save: SaveFile): boolean {
  return writeJson(storage, saveKey(save.packId), save);
}

export function clearSave(storage: StorageLike | undefined, packId: PackId): void {
  try {
    storage?.removeItem(saveKey(packId));
  } catch {
    /* storage unavailable */
  }
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function readMeta(storage: StorageLike | undefined): MetaState {
  const raw = readJson(storage, META_KEY);
  const meta = emptyMeta();
  if (!isRec(raw)) return meta;
  if (isRec(raw.prestige)) {
    for (const [pack, entry] of Object.entries(raw.prestige)) {
      if (!isRec(entry) || !isNum(entry.currency) || !isRec(entry.perks)) continue;
      const perks: Record<string, number> = {};
      for (const [perk, level] of Object.entries(entry.perks))
        if (isNum(level)) perks[perk] = level;
      meta.prestige[pack] = { currency: entry.currency, perks };
    }
  }
  if (isRec(raw.achievements)) {
    for (const [pack, earned] of Object.entries(raw.achievements)) {
      if (!isRec(earned)) continue;
      const out: Record<string, number> = {};
      for (const [id, at] of Object.entries(earned)) if (isNum(at)) out[id] = at;
      meta.achievements[pack] = out;
    }
  }
  if (isRec(raw.runsFinished)) {
    for (const [pack, n] of Object.entries(raw.runsFinished)) {
      if (isNum(n)) meta.runsFinished[pack] = n;
    }
  }
  meta.version = META_VERSION;
  return meta;
}

export function writeMeta(storage: StorageLike | undefined, meta: MetaState): boolean {
  return writeJson(storage, META_KEY, meta);
}

export function defaultSettings(prefersReducedMotion = false): Settings {
  return {
    reducedMotion: prefersReducedMotion,
    particles: 'high',
    numberFormat: 'short',
    sceneFps: 60,
    confirmBigSpends: true,
    sound: true,
    music: true,
    muted: false,
  };
}

export function readSettings(
  storage: StorageLike | undefined,
  prefersReducedMotion = false,
): Settings {
  const settings = defaultSettings(prefersReducedMotion);
  const raw = readJson(storage, SETTINGS_KEY);
  if (!isRec(raw)) return settings;
  if (typeof raw.reducedMotion === 'boolean') settings.reducedMotion = raw.reducedMotion;
  if (raw.particles === 'off' || raw.particles === 'low' || raw.particles === 'high') {
    settings.particles = raw.particles;
  }
  if (
    raw.numberFormat === 'short' ||
    raw.numberFormat === 'scientific' ||
    raw.numberFormat === 'words'
  ) {
    settings.numberFormat = raw.numberFormat;
  }
  if (raw.sceneFps === 30 || raw.sceneFps === 60) settings.sceneFps = raw.sceneFps;
  if (typeof raw.confirmBigSpends === 'boolean') settings.confirmBigSpends = raw.confirmBigSpends;
  if (typeof raw.sound === 'boolean') settings.sound = raw.sound;
  if (typeof raw.music === 'boolean') settings.music = raw.music;
  if (typeof raw.muted === 'boolean') settings.muted = raw.muted;
  return settings;
}

export function writeSettings(storage: StorageLike | undefined, settings: Settings): boolean {
  return writeJson(storage, SETTINGS_KEY, settings);
}
