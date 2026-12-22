import { create } from 'zustand';
import type { OfflineSummary } from '../engine/offline';
import type { Action, ActionResult, Engine, LogTone, Settings, Snapshot } from '../engine/types';
import {
  browserStorage,
  defaultSettings,
  readSettings,
  writeSettings,
} from '../engine/save/storage';
import { setMix, setScore, sfx } from './audio/player';
import type { SfxName } from './audio/synth';
import type { GameBundle } from './bundle';

export interface ToastItem {
  id: number;
  text: string;
  detail?: string;
  tone: LogTone | 'trophy' | 'error';
  ttl: number;
}

export type Overlay = null | 'settings' | 'achievements';

export interface ConfirmRequest {
  title: string;
  body?: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm(): void;
}

export interface UiState {
  bundle: GameBundle | null;
  snap: Snapshot | null;
  settings: Settings;
  toasts: ToastItem[];
  /** Phone bottom tab. */
  tab: 'make' | 'research' | 'mind' | 'more';
  /** Desktop lower-deck tab. */
  deck: string;
  /** Tabs holding a panel the player has not looked at yet. */
  dots: Record<string, boolean>;
  overlay: Overlay;
  confirm: ConfirmRequest | null;
  transition: { key: number; title: string; subtitle: string; art?: string } | null;
  savedAt: number;
  /** Polite announcements for screen readers. */
  announcement: string;
  /** Bumped on the moments that shake the screen: act changes and the ending. */
  shake: number;
  /** What happened while the player was away, shown once after loading. */
  welcome: OfflineSummary | null;
  /** A short-lived mascot reaction; `key` restarts the timer. */
  flash: { mood: string; key: number } | null;
  /** Debug speed multiplier. */
  speed: number;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

export const useUi = create<UiState>(() => ({
  bundle: null,
  snap: null,
  settings:
    typeof window === 'undefined'
      ? defaultSettings()
      : readSettings(browserStorage(), prefersReducedMotion()),
  toasts: [],
  tab: 'make',
  deck: 'research',
  dots: {},
  overlay: null,
  confirm: null,
  transition: null,
  savedAt: 0,
  announcement: '',
  shake: 0,
  welcome: null,
  flash: null,
  speed: 1,
}));

let engine: Engine | null = null;
let toastId = 0;

export function getEngine(): Engine | null {
  return engine;
}

/** Dispatches a player action to the bound engine. */
export function act(action: Action): ActionResult {
  if (!engine) return { ok: false, reason: 'invalid' };
  const result = engine.dispatch(action);
  const sound = result.ok
    ? ACTION_SOUNDS[action.type]
    : result.reason === 'cannot_afford'
      ? 'deny'
      : undefined;
  if (sound) sfx(sound);
  if (result.ok && action.type === 'choose') {
    react(useUi.getState().bundle?.mascot?.reaction(action.pointId, action.optionId));
  }
  return result;
}

/** Shows a mascot mood for a few seconds. */
function react(mood: string | undefined): void {
  if (mood) useUi.setState((s) => ({ flash: { mood, key: (s.flash?.key ?? 0) + 1 } }));
}

/** Player actions that make a sound. Sliders and dials are left quiet. */
const ACTION_SOUNDS: Partial<Record<Action['type'], SfxName>> = {
  click: 'click',
  buy: 'buy',
  buyUpgrade: 'research',
  choose: 'choose',
  allocate: 'choose',
  recycle: 'choose',
  toggle: 'choose',
  minigame: 'choose',
  prestigeBuy: 'research',
};

export function toast(text: string, tone: ToastItem['tone'] = 'info', detail?: string): void {
  const item: ToastItem = {
    id: ++toastId,
    text,
    detail,
    tone,
    ttl: tone === 'trophy' ? 5000 : 3200,
  };
  useUi.setState((s) => ({ toasts: [...s.toasts.slice(-3), item] }));
  setTimeout(() => dismissToast(item.id), item.ttl);
}

export function dismissToast(id: number): void {
  useUi.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
}

export function updateSettings(patch: Partial<Settings>): void {
  const settings = { ...useUi.getState().settings, ...patch };
  useUi.setState({ settings });
  setMix(settings);
  writeSettings(browserStorage(), settings);
}

export function setTab(tab: UiState['tab']): void {
  useUi.setState((s) => ({ tab, dots: { ...s.dots, [tab]: false } }));
}

export function setDeck(deck: string): void {
  useUi.setState((s) => ({ deck, dots: { ...s.dots, [deck]: false } }));
}

export function setOverlay(overlay: Overlay): void {
  useUi.setState({ overlay });
}

export function askConfirm(request: ConfirmRequest | null): void {
  useUi.setState({ confirm: request });
}

/** Upgrade ids already confirmed this session, so a big spend only asks once. */
const confirmed = new Set<string>();

/**
 * Buys a research node or failsafe. Asks first when the node is flagged `confirm`, or when the
 * big-spend setting is on and it would take more than half of a precious resource.
 */
export function buyUpgrade(id: string): void {
  const { bundle, snap, settings } = useUi.getState();
  if (!bundle || !snap) return;
  const def =
    bundle.pack.upgrades.find((u) => u.id === id) ??
    bundle.pack.epilogue?.find((u) => u.id === id) ??
    bundle.pack.failsafes.find((u) => u.id === id);
  const view = snap.upgrades[id];
  if (!def || !view) return;
  const buy = () => {
    const result = act({ type: 'buyUpgrade', id });
    if (!result.ok && result.reason === 'cannot_afford')
      toast('Not enough to buy that yet.', 'warn');
  };
  let question: string | undefined;
  if (def.confirm) question = `${def.name}?`;
  else if (settings.confirmBigSpends && !confirmed.has(id)) {
    for (const c of view.cost) {
      const res = bundle.pack.resources.find((r) => r.id === c.resource);
      const have = Number(snap.resources[c.resource]?.amount ?? 0);
      if (res?.precious && Number(c.amount) > have * 0.5 && Number(c.amount) <= have) {
        question = `Spend ${Number(c.amount).toLocaleString('en-US')} ${res.name.toLowerCase()}?`;
        break;
      }
    }
  }
  if (!question || view.state !== 'affordable') {
    buy();
    return;
  }
  askConfirm({
    title: question,
    body: def.description,
    confirmLabel: def.name,
    onConfirm: () => {
      confirmed.add(id);
      buy();
    },
  });
}

export function setSpeed(speed: 1 | 10 | 100): void {
  engine?.setSpeed(speed);
  useUi.setState({ speed });
}

/** Sounds for things that only show up by comparing two snapshots. */
function snapshotSounds(before: Snapshot, after: Snapshot): void {
  const offer = after.texts['opportunities.key'];
  if (offer && offer !== before.texts['opportunities.key']) sfx('offer');
  else if (!offer && before.texts['opportunities.key']) {
    sfx(after.texts['opportunities.won'] !== before.texts['opportunities.won'] ? 'won' : 'missed');
  }
  if (after.pending.finale && !before.pending.finale) sfx('finale');
}

/**
 * Binds an engine to the store: snapshots arrive at 10 Hz, bus events become toasts, tab dots,
 * act transitions and announcements. Returns the unbind function.
 */
export function bindEngine(next: Engine, bundle: GameBundle): () => void {
  engine = next;
  const pack = bundle.pack;
  useUi.setState({
    bundle,
    snap: next.snapshot(),
    toasts: [],
    tab: 'make',
    deck: 'research',
    dots: {},
    overlay: null,
    transition: null,
    speed: 1,
    welcome: null,
    flash: null,
  });
  setMix(useUi.getState().settings);
  const playAct = (act: number) => setScore(bundle.score?.[act] ?? null);
  playAct(next.snapshot().act);
  const offs = [
    next.subscribe((snap) => {
      const before = useUi.getState().snap;
      if (before) snapshotSounds(before, snap);
      useUi.setState((s) => {
        const finale = !!snap.pending.finale && !s.snap?.pending.finale;
        return finale ? { snap, shake: s.shake + 1 } : { snap };
      });
    }),
    next.on('eventOffered', () => sfx('story')),
    next.on('choiceOffered', () => sfx('story')),
    next.on('battle', ({ phase, data }) => {
      if (phase === 'end') sfx((data as { won: boolean }).won ? 'won' : 'missed');
    }),
    next.on('unlocked', ({ panel }) => {
      const def = pack.panels.find((p) => p.id === panel);
      if (!def) return;
      sfx('unlock');
      useUi.setState((s) => {
        const dots = { ...s.dots };
        if (def.tab !== 'make' && s.deck !== def.tab) dots[def.tab] = true;
        const phoneTab = def.tab === 'games' || def.tab === 'build' ? 'more' : def.tab;
        if (s.tab !== phoneTab) dots[phoneTab] = true;
        return { dots, announcement: `${def.title} panel available` };
      });
    }),
    next.on('achievement', ({ id }) => {
      const def = pack.achievements.find((a) => a.id === id);
      if (!def) return;
      toast(def.name, 'trophy', def.description);
      sfx('achievement');
      // A choice's reaction outranks the cheer for any achievement it unlocks.
      if (!useUi.getState().flash) react(bundle.mascot?.cheer);
      useUi.setState({ announcement: `Achievement: ${def.name}` });
    }),
    next.on('log', ({ text }) => useUi.setState({ announcement: text })),
    next.on('actChanged', ({ to }) => {
      const def = pack.acts.find((a) => a.id === to);
      sfx('act');
      playAct(to);
      useUi.setState((s) => ({
        shake: s.shake + 1,
        transition: {
          key: (s.transition?.key ?? 0) + 1,
          title: def?.name ?? '',
          subtitle: pack.text[`act.${to}.subtitle`] ?? '',
          art: bundle.actArt?.[to],
        },
      }));
    }),
    next.on('saved', ({ at }) => useUi.setState({ savedAt: at })),
    next.on('error', ({ message }) => toast(message, 'error')),
    next.on('reset', () => {
      const snap = next.snapshot();
      playAct(snap.act);
      useUi.setState({ snap, dots: {}, toasts: [] });
    }),
  ];
  const onHide = () => {
    if (document.hidden) next.save();
  };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', onHide);
  next.start();
  return () => {
    next.stop();
    next.save();
    for (const off of offs) off();
    setScore(null);
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', onHide);
    if (engine === next) engine = null;
    useUi.setState({ bundle: null, snap: null });
  };
}
