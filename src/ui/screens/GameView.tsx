import { AnimatePresence } from 'motion/react';
import { lazy, Suspense, useEffect, useMemo } from 'react';
import type { Engine, PanelDef, TabId } from '../../engine/types';
import { ActTransition } from '../components/ActTransition';
import { BigButton } from '../components/BigButton';
import { ChoiceModal } from '../components/ChoiceModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ConsoleStrip } from '../components/ConsoleStrip';
import { BackIcon, GearIcon, SpeakerIcon, TrophyIcon } from '../components/icons';
import { MascotPortrait } from '../components/MascotPortrait';
import { NumberTicker } from '../components/NumberTicker';
import { HelpButton } from '../components/HelpButton';
import { Panel } from '../components/Panel';
import { StoryCard } from '../components/StoryCard';
import { ToastStack } from '../components/Toast';
import { resourceKind, useBreakpoint, useBundle, useShake, useSnap } from '../hooks';
import { SceneCanvas } from '../scene/SceneCanvas';
import {
  act,
  askConfirm,
  buyUpgrade,
  setDeck,
  setOverlay,
  setTab,
  updateSettings,
  useUi,
  type UiState,
} from '../store';
import { themeVars } from '../theme';
import { navigate } from '../useHashRoute';
import { Achievements } from './Achievements';
import { Settings } from './Settings';
import { CostChips } from '../components/CostChips';
import { Finale } from '../components/Finale';
import { AdviceBar } from '../components/AdviceBar';
import { ClipRush } from '../components/ClipRush';
import { GoalLine, OfferBanner } from '../components/Engage';
import { WelcomeBack } from '../components/WelcomeBack';
import { PanelBulk, PanelWidgets } from './Widgets';

const DebugPanel = import.meta.env.VITE_DEBUG
  ? lazy(() => import('./DebugPanel').then((m) => ({ default: m.DebugPanel })))
  : null;

const DECK_TABS: TabId[] = ['research', 'mind', 'games', 'build'];
const PHONE_TABS: UiState['tab'][] = ['make', 'research', 'mind', 'more'];

/** Ids of the panels currently revealed for a tab, as a stable string. */
function usePanels(tabs: TabId[]): PanelDef[] {
  const { pack } = useBundle();
  const key = useSnap((s) =>
    pack.panels
      .filter((p) => tabs.includes(p.tab) && p.acts.includes(s.act) && s.panels[`panel.${p.id}`])
      .map((p) => p.id)
      .join(','),
  );
  return useMemo(() => {
    const ids = key ? key.split(',') : [];
    return pack.panels.filter((p) => ids.includes(p.id));
  }, [key, pack]);
}

function PanelList({ tabs, className }: { tabs: TabId[]; className?: string }) {
  const panels = usePanels(tabs);
  return (
    <div className={className ?? 'flex flex-col gap-3'}>
      {panels.map((p) => (
        <Panel
          key={p.id}
          title={p.title}
          actions={
            <div className="flex items-center gap-2">
              <PanelBulk panel={p} />
              <HelpButton topic={p.title} lines={p.help ?? []} />
            </div>
          }
          testId={`panel-${p.id}`}
        >
          <PanelWidgets panel={p} />
        </Panel>
      ))}
    </div>
  );
}

function TopBar({ compact }: { compact: boolean }) {
  const { pack, icons, custom } = useBundle();
  const actId = useSnap((s) => s.act);
  const actDef = pack.acts.find((a) => a.id === actId);
  const headline = pack.resources.find((r) => r.id === actDef?.headline);
  const amount = useSnap((s) => (headline ? (s.resources[headline.id]?.amount ?? '0') : '0'));
  const earned = useSnap((s) => Object.keys(s.achievements).length);
  const savedAt = useUi((s) => s.savedAt);
  const muted = useUi((s) => s.settings.muted);
  const Icon = headline ? icons[headline.icon] : undefined;
  const TopSlot = custom?.topbar;
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-1 border-b border-line bg-panel px-2 md:gap-3 md:px-4">
      <button
        type="button"
        aria-label="Back to launcher"
        onClick={() => navigate('')}
        className="flex h-11 w-11 items-center justify-center rounded-theme text-dim hover:text-ink"
      >
        <BackIcon />
      </button>
      {!compact && (
        <div className="min-w-0">
          <p className="truncate font-heading text-sm font-semibold uppercase tracking-[0.2em] text-ink">
            {pack.title}
          </p>
          <p className="truncate text-xs text-dim" data-testid="act-name">
            Act {actId} · {actDef?.name}
          </p>
        </div>
      )}
      <div className="flex min-w-0 flex-1 items-center justify-center gap-2" data-testid="headline">
        {Icon && <Icon className="shrink-0 text-accent" />}
        <NumberTicker
          value={amount}
          kind={resourceKind(headline)}
          className={`truncate text-ink md:text-2xl ${compact && TopSlot ? 'text-base' : 'text-xl'}`}
        />
        {/* Phones with a season ring have no room for the unit; the icon names it. */}
        <span className={compact && TopSlot ? 'sr-only' : 'shrink-0 text-xs text-dim'}>
          {headline?.name.toLowerCase()}
        </span>
      </div>
      {TopSlot && <TopSlot />}
      <button
        type="button"
        aria-label={`Achievements, ${earned} of ${pack.achievements.length} earned`}
        data-testid="open-achievements"
        onClick={() => setOverlay('achievements')}
        className="relative flex h-11 w-11 items-center justify-center rounded-theme text-dim hover:text-ink"
      >
        <TrophyIcon />
        {earned > 0 && (
          <span className="num absolute right-0.5 top-0.5 rounded-full bg-accent2 px-1 text-[10px] font-bold text-bg">
            {earned}
          </span>
        )}
      </button>
      {!compact && (
        <button
          type="button"
          aria-label="Classic text view"
          title="Classic text view"
          data-testid="classic-view"
          onClick={() => navigate(`${pack.id}/classic`)}
          className="num flex h-11 min-w-11 items-center justify-center rounded-theme px-1 text-xs text-dim hover:text-ink"
        >
          TXT
        </button>
      )}
      <button
        type="button"
        aria-label={muted ? 'Unmute sound' : 'Mute sound'}
        aria-pressed={muted}
        data-testid="mute"
        onClick={() => updateSettings({ muted: !muted })}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-theme text-dim hover:text-ink"
      >
        <SpeakerIcon muted={muted} />
      </button>
      <button
        type="button"
        aria-label="Settings"
        data-testid="open-settings"
        onClick={() => setOverlay('settings')}
        className="flex h-11 w-11 items-center justify-center rounded-theme text-dim hover:text-ink"
      >
        <GearIcon />
      </button>
      {!compact && (
        <span
          key={savedAt}
          className="flex items-center gap-1 text-xs text-dim"
          data-testid="save-indicator"
        >
          <span className={`h-2 w-2 rounded-full ${savedAt ? 'bg-good' : 'bg-line'}`} />
          {savedAt ? 'saved' : 'unsaved'}
        </span>
      )}
    </header>
  );
}

function Primary() {
  const { pack } = useBundle();
  const actId = useSnap((s) => s.act);
  const click = pack.acts.find((a) => a.id === actId)?.click;
  const enabled = useSnap((s) => s.values['click.enabled'] ?? 1);
  if (!click || enabled === 0) return null;
  return (
    <BigButton
      label={click.label}
      testId="big-button"
      onPress={() => {
        const before = clickAmount();
        const result = act({ type: 'click', target: click.target });
        return result.ok ? `+${before}` : null;
      }}
    />
  );
}

/** What one press makes, for the pop-up number (packs publish it as a value). */
function clickAmount(): number {
  return useUi.getState().snap?.values['click.amount'] ?? 1;
}

function FailsafeBanner() {
  const { pack } = useBundle();
  const key = useSnap((s) =>
    pack.failsafes
      .filter((f) => s.upgrades[f.id] && s.upgrades[f.id].state !== 'hidden')
      .map((f) => `${f.id}:${s.upgrades[f.id].state}`)
      .join(','),
  );
  const costs = useSnap((s) => s.upgrades);
  if (!key) return null;
  const shown = key.split(',').map((entry) => entry.split(':') as [string, string]);
  return (
    <div className="flex flex-col gap-2" role="alert">
      {shown.map(([id, state]) => {
        const def = pack.failsafes.find((f) => f.id === id);
        if (!def) return null;
        return (
          <div
            key={id}
            data-testid={`failsafe-${id}`}
            className="flex items-center gap-3 rounded-theme border border-accent2 bg-raised px-3 py-2"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-accent2">{def.name}</span>
              <span className="block text-xs text-dim">{def.description}</span>
            </span>
            <CostChips costs={costs[id]?.cost ?? []} />
            <button
              type="button"
              aria-disabled={state !== 'affordable'}
              onClick={() => buyUpgrade(id)}
              className={`min-h-[44px] rounded-theme border px-3 text-sm ${
                state === 'affordable'
                  ? 'border-accent2 font-bold text-accent2'
                  : 'border-line text-dim'
              }`}
            >
              Use
            </button>
          </div>
        );
      })}
    </div>
  );
}

function tabLabel(text: Record<string, string>, id: string): string {
  return text[`tab.${id}`] ?? id.charAt(0).toUpperCase() + id.slice(1);
}

function Deck() {
  const { pack } = useBundle();
  const deck = useUi((s) => s.deck);
  const dots = useUi((s) => s.dots);
  const available = useSnap((s) =>
    DECK_TABS.filter((t) =>
      pack.panels.some((p) => p.tab === t && p.acts.includes(s.act) && s.panels[`panel.${p.id}`]),
    ).join(','),
  );
  const tabs = available ? (available.split(',') as TabId[]) : [];
  const current = tabs.includes(deck as TabId) ? (deck as TabId) : tabs[0];
  if (tabs.length === 0) return null;
  return (
    <section className="rounded-theme border border-line bg-panel" data-testid="deck">
      <div role="tablist" className="flex gap-1 border-b border-line px-2 pt-2">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={t === current}
            data-testid={`deck-${t}`}
            onClick={() => setDeck(t)}
            className={`relative min-h-[44px] rounded-t-theme px-4 font-heading text-sm uppercase tracking-widest ${
              t === current
                ? 'border border-b-0 border-line bg-raised font-semibold text-accent'
                : 'text-dim hover:text-ink'
            }`}
          >
            {tabLabel(pack.text, t)}
            {dots[t] && t !== current && (
              <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-accent2" />
            )}
          </button>
        ))}
      </div>
      <div className="p-3" role="tabpanel">
        {current && (
          <PanelList
            tabs={[current]}
            className={
              current === 'research'
                ? 'flex flex-col gap-3'
                : 'grid grid-cols-1 gap-3 lg:grid-cols-2'
            }
          />
        )}
      </div>
    </section>
  );
}

function PhoneTabs() {
  const { pack } = useBundle();
  const tab = useUi((s) => s.tab);
  const dots = useUi((s) => s.dots);
  return (
    <nav
      className="z-30 grid shrink-0 grid-cols-4 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)]"
      aria-label="Sections"
    >
      {PHONE_TABS.map((t) => (
        <button
          key={t}
          type="button"
          aria-current={t === tab ? 'page' : undefined}
          data-testid={`tab-${t}`}
          onClick={() => setTab(t)}
          className={`relative min-h-[52px] font-heading text-xs uppercase tracking-widest ${
            t === tab ? 'font-semibold text-accent' : 'text-dim'
          }`}
        >
          {tabLabel(pack.text, t)}
          {dots[t] && t !== tab && (
            <span className="absolute right-4 top-2 h-2 w-2 rounded-full bg-accent2" />
          )}
        </button>
      ))}
    </nav>
  );
}

function MoreMenu() {
  const { pack } = useBundle();
  return (
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        onClick={() => setOverlay('achievements')}
        className="min-h-[48px] rounded-theme border border-line bg-panel text-sm text-ink"
      >
        Achievements
      </button>
      <button
        type="button"
        onClick={() => setOverlay('settings')}
        className="min-h-[48px] rounded-theme border border-line bg-panel text-sm text-ink"
      >
        Settings
      </button>
      <button
        type="button"
        data-testid="classic-view"
        onClick={() => navigate(`${pack.id}/classic`)}
        className="col-span-2 min-h-[48px] rounded-theme border border-line bg-panel text-sm text-ink"
      >
        Classic text view
      </button>
    </div>
  );
}

function Scene({ engine, className }: { engine: Engine; className?: string }) {
  const { pack, scenes } = useBundle();
  const actId = useSnap((s) => s.act);
  const key = pack.acts.find((a) => a.id === actId)?.scene ?? '';
  const factory = scenes[key];
  return (
    <div
      className={`overflow-hidden rounded-theme border border-line bg-bg ${className ?? ''}`}
      data-testid="scene"
    >
      {factory && <SceneCanvas key={key} engine={engine} factory={factory} theme={pack.theme} />}
    </div>
  );
}

function Overlays() {
  const { art, choiceArt } = useBundle();
  const { pack } = useBundle();
  const choice = useSnap((s) => s.pending.choice);
  const event = useSnap((s) => s.pending.event);
  const finale = useSnap((s) => s.pending.finale);
  const FinaleArt = finale?.art ? art[finale.art] : undefined;
  const overlay = useUi((s) => s.overlay);
  const confirm = useUi((s) => s.confirm);
  const Art = event ? art[event.art] : undefined;
  return (
    <>
      {choice && (
        <ChoiceModal
          key={choice.pointId}
          prompt={choice}
          art={choiceArt}
          onPick={(optionId) => act({ type: 'choose', pointId: choice.pointId, optionId })}
        />
      )}
      {event && (
        <StoryCard
          key={event.eventId}
          prompt={event}
          art={Art ? <Art /> : null}
          onPick={(optionId) => act({ type: 'choose', pointId: event.eventId, optionId })}
        />
      )}
      {finale && (
        <Finale
          key={finale.ending}
          prompt={finale}
          art={FinaleArt ? <FinaleArt /> : null}
          againLabel={pack.text['finale.again'] ?? 'Begin again'}
          onAgain={() => act({ type: 'choose', pointId: 'finale', optionId: 'again' })}
        />
      )}
      <AnimatePresence>
        {overlay === 'settings' && <Settings key="settings" />}
        {overlay === 'achievements' && <Achievements key="achievements" />}
      </AnimatePresence>
      {confirm && (
        <ConfirmDialog
          title={confirm.title}
          confirmLabel={confirm.confirmLabel}
          danger={confirm.danger}
          onCancel={() => askConfirm(null)}
          onConfirm={() => {
            askConfirm(null);
            confirm.onConfirm();
          }}
        >
          {confirm.body}
        </ConfirmDialog>
      )}
      <WelcomeBack />
      <ActTransition />
      <ToastStack />
      {DebugPanel && (
        <Suspense fallback={null}>
          <DebugPanel />
        </Suspense>
      )}
    </>
  );
}

function useShortcuts(phone: boolean) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const state = useUi.getState();
      const blocked = !!state.snap?.paused || !!state.confirm;
      if (e.key === 'Escape') {
        if (state.overlay) setOverlay(null);
        window.dispatchEvent(new CustomEvent('ui:escape'));
        return;
      }
      if (e.key === 'm' || e.key === 'M') {
        if (!e.repeat) updateSettings({ muted: !state.settings.muted });
        return;
      }
      if (blocked || state.overlay) return;
      if (e.code === 'Space') {
        if (target?.tagName === 'BUTTON' && !target.hasAttribute('data-big-button')) return;
        e.preventDefault();
        if (e.repeat) return;
        const big = document.querySelector<HTMLButtonElement>('[data-big-button]');
        if (big && target !== big) big.click();
        return;
      }
      const index = ['1', '2', '3', '4'].indexOf(e.key);
      if (index >= 0) {
        if (phone) setTab(PHONE_TABS[index]);
        else if (index === 0) window.scrollTo({ top: 0, behavior: 'smooth' });
        else setDeck(DECK_TABS[index - 1]);
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        if (phone) setTab('research');
        else {
          setDeck('research');
          document
            .querySelector('[data-testid="deck"]')
            ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phone]);
}

/** The log, with the narrator's portrait beside it where a game has one. */
function Console({ lines }: { lines?: number }) {
  return (
    <div className="flex items-stretch gap-2">
      <MascotPortrait className="h-[72px] w-[72px] self-start" />
      <ConsoleStrip lines={lines} className="min-w-0 flex-1" />
    </div>
  );
}

export function GameView({ engine }: { engine: Engine }) {
  const { pack } = useBundle();
  const bp = useBreakpoint();
  const tab = useUi((s) => s.tab);
  const reduced = useUi((s) => s.settings.reducedMotion);
  const announcement = useUi((s) => s.announcement);
  useShortcuts(bp === 'phone');
  const shakeRef = useShake<HTMLDivElement>();

  const live = (
    <p className="sr-only" aria-live="polite">
      {announcement}
    </p>
  );
  const rootClass = `themed font-body ${reduced ? 'reduced-motion' : ''}`;

  if (bp === 'phone') {
    return (
      <div
        className={`${rootClass} flex h-[100dvh] flex-col overflow-hidden`}
        style={themeVars(pack.theme)}
        data-layout="phone"
      >
        <TopBar compact />
        <AdviceBar className="shrink-0 rounded-none border-x-0" />
        <div ref={shakeRef} className="flex min-h-0 flex-1 flex-col">
          <Scene
            engine={engine}
            className="h-[34dvh] shrink-0 rounded-none border-x-0 border-t-0"
          />
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overflow-x-hidden p-3">
            <Primary />
            <ClipRush />
            <OfferBanner />
            <GoalLine />
            <FailsafeBanner />
            {tab === 'make' && (
              <>
                <Console lines={2} />
                <PanelList tabs={['make']} />
              </>
            )}
            {tab === 'research' && <PanelList tabs={['research']} />}
            {tab === 'mind' && <PanelList tabs={['mind']} />}
            {tab === 'more' && (
              <>
                <PanelList tabs={['games', 'build']} />
                <MoreMenu />
              </>
            )}
          </div>
        </div>
        <PhoneTabs />
        {live}
        <Overlays />
      </div>
    );
  }

  if (bp === 'tablet') {
    return (
      <div className={`${rootClass} min-h-full`} style={themeVars(pack.theme)} data-layout="tablet">
        <TopBar compact={false} />
        <AdviceBar className="sticky top-14 z-20 mx-3 mt-2" />
        <div ref={shakeRef} className="flex flex-col gap-3 p-3">
          <Scene engine={engine} className="aspect-[16/8] w-full" />
          <Console />
          <Primary />
          <ClipRush />
          <OfferBanner />
          <GoalLine />
          <FailsafeBanner />
          <PanelList tabs={['make']} className="grid grid-cols-2 items-start gap-3" />
          <Deck />
        </div>
        {live}
        <Overlays />
      </div>
    );
  }

  return (
    <div className={`${rootClass} min-h-full`} style={themeVars(pack.theme)} data-layout="desktop">
      <TopBar compact={false} />
      <AdviceBar className="sticky top-14 z-20 mx-auto mt-2 w-[calc(100%-1.5rem)] max-w-[1656px]" />
      <div ref={shakeRef} className="mx-auto flex max-w-[1680px] flex-col gap-3 p-3">
        <div className="grid grid-cols-[58fr_42fr] gap-3">
          <div className="flex flex-col gap-3">
            <Scene engine={engine} className="aspect-[16/10] w-full" />
            <Console />
          </div>
          {/* The primary column is exactly as tall as the scene and scrolls inside itself. */}
          <div className="relative min-h-[420px] self-stretch">
            <div className="absolute inset-0 flex flex-col gap-3">
              <Primary />
              <ClipRush />
              <OfferBanner />
              <GoalLine />
              <FailsafeBanner />
              <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pr-1">
                <PanelList tabs={['make']} />
              </div>
            </div>
          </div>
        </div>
        <Deck />
      </div>
      {live}
      <Overlays />
    </div>
  );
}
