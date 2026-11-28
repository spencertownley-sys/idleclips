import { compressToBase64, decompressFromBase64 } from 'lz-string';
import { Decimal } from '../decimal';
import { SAVE_VERSION } from '../state';
import type { GameState, ImportResult, LogEntry, PackId, SaveFile } from '../types';
import { migrate } from './migrate';

/** Imports larger than this are rejected before any parsing. */
export const MAX_IMPORT_CHARS = 1_000_000;

function decimalsToStrings(map: Record<string, Decimal>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of Object.keys(map).sort()) out[key] = map[key].toString();
  return out;
}

export function serializeState(s: GameState): Record<string, unknown> {
  return {
    packId: s.packId,
    version: s.version,
    seed: s.seed,
    time: s.time,
    act: s.act,
    resources: decimalsToStrings(s.resources),
    counts: { ...s.counts },
    flags: { ...s.flags },
    upgrades: { ...s.upgrades },
    choices: { ...s.choices },
    eventsSeen: { ...s.eventsSeen },
    stats: decimalsToStrings(s.stats),
    systems: JSON.parse(JSON.stringify(s.systems)) as Record<string, unknown>,
    log: s.log.map((l) => ({ ...l })),
  };
}

export function toSaveFile(s: GameState, savedAt: number): SaveFile {
  return {
    format: 'idleclips-save',
    version: s.version,
    packId: s.packId,
    savedAt,
    state: serializeState(s),
  };
}

/* ------------------------------------------------------------ schema check */

type Rec = Record<string, unknown>;

function isRecord(v: unknown): v is Rec {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function recordOf(v: unknown, check: (x: unknown) => boolean): v is Rec {
  if (!isRecord(v)) return false;
  for (const key of Object.keys(v)) if (!check(v[key])) return false;
  return true;
}

function isDecimalString(v: unknown): boolean {
  if (typeof v !== 'string' || v.length > 64) return false;
  if (!/^-?(\d+(\.\d+)?|\.\d+)(e[+-]?\d+)?$/i.test(v)) return false;
  const d = new Decimal(v);
  return Number.isFinite(d.mantissa) && Number.isFinite(d.exponent);
}

function isPlainJson(v: unknown, depth = 0): boolean {
  if (depth > 12) return false;
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return true;
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every((x) => isPlainJson(x, depth + 1));
  if (isRecord(v)) return Object.keys(v).every((k) => isPlainJson(v[k], depth + 1));
  return false;
}

function isLogEntry(v: unknown): v is LogEntry {
  return (
    isRecord(v) &&
    isFiniteNumber(v.t) &&
    typeof v.text === 'string' &&
    (v.tone === 'info' || v.tone === 'good' || v.tone === 'warn' || v.tone === 'story')
  );
}

/** True when `raw` has exactly the shape of a serialized GameState. */
export function isValidStateJson(raw: unknown): raw is Rec {
  if (!isRecord(raw)) return false;
  return (
    typeof raw.packId === 'string' &&
    isFiniteNumber(raw.version) &&
    isFiniteNumber(raw.seed) &&
    isFiniteNumber(raw.time) &&
    (raw.act === 1 || raw.act === 2 || raw.act === 3 || raw.act === 4) &&
    recordOf(raw.resources, isDecimalString) &&
    recordOf(raw.counts, isFiniteNumber) &&
    recordOf(raw.flags, (x) => typeof x === 'boolean') &&
    recordOf(raw.upgrades, isFiniteNumber) &&
    recordOf(raw.choices, (x) => typeof x === 'string') &&
    recordOf(raw.eventsSeen, (x) => typeof x === 'string') &&
    recordOf(raw.stats, isDecimalString) &&
    recordOf(raw.systems, (x) => isRecord(x) && isPlainJson(x)) &&
    Array.isArray(raw.log) &&
    raw.log.length <= 200 &&
    raw.log.every(isLogEntry)
  );
}

function stringsToDecimals(map: Rec): Record<string, Decimal> {
  const out: Record<string, Decimal> = {};
  for (const key of Object.keys(map)) out[key] = new Decimal(map[key] as string);
  return out;
}

/** Rebuilds a live GameState from validated JSON. */
export function deserializeState(raw: Rec): GameState {
  return {
    packId: raw.packId as PackId,
    version: raw.version as number,
    seed: raw.seed as number,
    time: raw.time as number,
    act: raw.act as GameState['act'],
    resources: stringsToDecimals(raw.resources as Rec),
    counts: { ...(raw.counts as Record<string, number>) },
    flags: { ...(raw.flags as Record<string, boolean>) },
    upgrades: { ...(raw.upgrades as Record<string, number>) },
    choices: { ...(raw.choices as Record<string, string>) },
    eventsSeen: { ...(raw.eventsSeen as Record<string, string>) },
    stats: stringsToDecimals(raw.stats as Rec),
    systems: JSON.parse(JSON.stringify(raw.systems)) as Record<string, unknown>,
    log: (raw.log as LogEntry[]).map((l) => ({ t: l.t, text: l.text, tone: l.tone })),
  };
}

export type LoadResult =
  { code: 'ok'; state: GameState; savedAt: number } | { code: Exclude<ImportResult['code'], 'ok'> };

/** Validates, migrates and deserializes a parsed save object for `packId`. */
export function loadSaveObject(raw: unknown, packId: PackId): LoadResult {
  if (!isRecord(raw) || raw.format !== 'idleclips-save') return { code: 'not_a_save' };
  if (!isFiniteNumber(raw.version) || typeof raw.packId !== 'string' || !isRecord(raw.state)) {
    return { code: 'corrupt' };
  }
  if (raw.packId !== packId) return { code: 'wrong_game' };
  if (raw.version > SAVE_VERSION) return { code: 'too_new' };
  let migrated: SaveFile;
  try {
    migrated = migrate(raw as unknown as SaveFile);
  } catch {
    return { code: 'corrupt' };
  }
  if (!isValidStateJson(migrated.state) || migrated.state.packId !== packId) {
    return { code: 'corrupt' };
  }
  const state = deserializeState(migrated.state);
  state.version = SAVE_VERSION;
  return { code: 'ok', state, savedAt: isFiniteNumber(raw.savedAt) ? raw.savedAt : 0 };
}

export function encodeExport(save: SaveFile): string {
  return compressToBase64(JSON.stringify(save));
}

/** Decodes export text into a parsed object, or null when it is not one of ours. */
export function decodeExport(text: string): unknown {
  if (typeof text !== 'string' || text.length === 0 || text.length > MAX_IMPORT_CHARS) return null;
  const trimmed = text.trim();
  try {
    const json = trimmed.startsWith('{') ? trimmed : decompressFromBase64(trimmed);
    if (!json || json.length > MAX_IMPORT_CHARS * 8) return null;
    return JSON.parse(json) as unknown;
  } catch {
    return null;
  }
}

/** Stable 32-bit FNV-1a hash of a state, for determinism checks. */
export function hashState(s: GameState): string {
  const text = stableStringify(serializeState(s));
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function stableStringify(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  if (isRecord(v)) {
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(v[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v) ?? 'null';
}
