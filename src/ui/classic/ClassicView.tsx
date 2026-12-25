import { lazy, Suspense, useMemo } from 'react';
import type { Engine, PanelDef, TabId, UpgradeDef } from '../../engine/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ToastStack } from '../components/Toast';
import { resourceKind, useBundle, useFormat, useSnap } from '../hooks';
import { Achievements } from '../screens/Achievements';
import { Settings } from '../screens/Settings';
import { act, askConfirm, buyUpgrade, setOverlay, toast, updateSettings, useUi } from '../store';
import { themeVars } from '../theme';
import { navigate } from '../useHashRoute';
import { useGoal, useGoalNumbers, useOffer } from '../components/Engage';
import { ClassicWelcome } from '../components/WelcomeBack';
import { Btn, ClassicPanel, useCostText } from './ClassicWidgets';
import { classicTheme } from './theme';
import { HelpButton } from '../components/HelpButton';
import { AdviceBar } from '../components/AdviceBar';
import { ClipRush } from '../components/ClipRush';

const DebugPanel = import.meta.env.VITE_DEBUG
  ? lazy(() => import('../screens/DebugPanel').then((m) => ({ default: m.DebugPanel })))
  : null;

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

function Header() {
  const { pack, classic } = useBundle();
  const actId = useSnap((s) => s.act);
  const actDef = pack.acts.find((a) => a.id === actId);
  const headline = pack.resources.find((r) => r.id === actDef?.headline);
  const amount = useSnap((s) => (headline ? (s.resources[headline.id]?.amount ?? '0') : '0'));
  const earned = useSnap((s) => Object.keys(s.achievements).length);
  const muted = useUi((s) => s.settings.muted);
  const format = useFormat();
  const Season = classic?.topbar;
  return (
    <header className="cl-header">
      <div className="cl-headline" data-testid="headline">
        {headline?.name ?? ''}: {format(amount, resourceKind(headline))}
      </div>
      <div className="cl-line cl-dim" data-testid="act-name">
        {pack.title} · Act {actId}: {actDef?.name}
        {Season && (
          <>
            {' · '}
            <Season />
          </>
        )}
      </div>
      <nav className="cl-line" aria-label="Game">
        <Btn onClick={() => navigate('')}>launcher</Btn>{' '}
        <Btn onClick={() => navigate(pack.id)} testId="modern-view">
          modern view
        </Btn>{' '}
        <Btn onClick={() => setOverlay('achievements')}>
          achievements {earned}/{pack.achievements.length}
        </Btn>{' '}
        <Btn onClick={() => updateSettings({ muted: !muted })} testId="mute">
          {muted ? 'sound: off' : 'sound: on'}
        </Btn>{' '}
        <Btn onClick={() => setOverlay('settings')}>settings</Btn>
      </nav>
    </header>
  );
}

/** Story events, choices and endings as a plain text box at the top of the page. */
function Prompt() {
  const { pack } = useBundle();
  const choice = useSnap((s) => s.pending.choice);
  const event = useSnap((s) => s.pending.event);
  const finale = useSnap((s) => s.pending.finale);
  if (finale) {
    return (
      <section className="cl-prompt" role="dialog" aria-label={finale.title} data-testid="finale">
        <h2 className="cl-h">{finale.title}</h2>
        {finale.lines.map((l) => (
          <p key={l}>{l}</p>
        ))}
        <p>{finale.reward}</p>
        <Btn
          onClick={() => act({ type: 'choose', pointId: 'finale', optionId: 'again' })}
          testId="finale-again"
        >
          {pack.text['finale.again'] ?? 'Begin again'}
        </Btn>
      </section>
    );
  }
  if (event) {
    return (
      <section
        className="cl-prompt"
        role="dialog"
        aria-label={event.title}
        data-testid="story-card"
      >
        <h2 className="cl-h">{event.title}</h2>
        <p>{event.body}</p>
        <p className="cl-dim">Paused until you choose.</p>
        {event.options.map((o) => (
          <div key={o.id} className="cl-line">
            <Btn
              onClick={() => {
                act({ type: 'choose', pointId: event.eventId, optionId: o.id });
                if (o.result) toast(o.result, 'story');
              }}
              testId={`story-${o.id}`}
            >
              {o.label}
            </Btn>
          </div>
        ))}
      </section>
    );
  }
  if (choice) {
    return (
      <section
        className="cl-prompt"
        role="dialog"
        aria-label={choice.title}
        data-testid="choice-modal"
      >
        <h2 className="cl-h">{choice.title}</h2>
        <p className="cl-dim">Paused until you choose.</p>
        {choice.options.map((o) => (
          <div key={o.id} className="cl-line">
            <Btn
              onClick={() => act({ type: 'choose', pointId: choice.pointId, optionId: o.id })}
              testId={`choice-${o.id}`}
            >
              {o.name}
            </Btn>{' '}
            <span className="cl-dim">{o.description}</span>
          </div>
        ))}
      </section>
    );
  }
  return null;
}

function MakeButton() {
  const { pack } = useBundle();
  const actId = useSnap((s) => s.act);
  const click = pack.acts.find((a) => a.id === actId)?.click;
  const enabled = useSnap((s) => s.values['click.enabled'] ?? 1);
  if (!click || enabled === 0) return null;
  return (
    <div className="cl-line cl-make">
      <button
        type="button"
        className="cl-btn cl-big"
        data-big-button
        data-testid="big-button"
        onClick={() => act({ type: 'click', target: click.target })}
      >
        {click.label}
      </button>
    </div>
  );
}

function asciiBar(fraction: number, width = 20): string {
  const full = Math.round(Math.max(0, Math.min(1, fraction)) * width);
  return `[${'#'.repeat(full)}${'.'.repeat(width - full)}]`;
}

function ClassicGoal() {
  const goal = useGoal();
  const numbers = useGoalNumbers();
  if (!goal) return null;
  return (
    <div className="cl-line" data-testid="goal">
      Next: {goal.text} <span className="cl-dim">{numbers(goal.have, goal.need, goal.unit)}</span>{' '}
      {asciiBar(goal.fraction)}{' '}
      {goal.hint && <HelpButton topic="your next goal" lines={[goal.text, goal.hint]} plain />}
    </div>
  );
}

function ClassicOffer() {
  const offer = useOffer();
  const format = useFormat();
  if (!offer) return null;
  return (
    <div className="cl-prompt" role="status" data-testid="opportunity">
      <div className="cl-line">
        * {offer.title.toUpperCase()}: {offer.text}
      </div>
      <div className="cl-line">
        {format(Math.floor(offer.have), 'int')} / {format(offer.need, 'int')}{' '}
        {asciiBar(offer.fraction)} {Math.ceil(offer.left)} s left · reward {offer.reward}
      </div>
    </div>
  );
}

/** Research as a plain list: whatever can be researched now, failsafes first. */
function Research() {
  const { pack } = useBundle();
  const researchHelp = pack.panels.find((p) => p.id === 'research')?.help ?? [];
  const open = useSnap((s) =>
    pack.panels.some(
      (p) => p.widgets.some((w) => w.kind === 'research') && s.panels[`panel.${p.id}`],
    ),
  );
  const nodes = useMemo(
    () => [...pack.failsafes, ...pack.upgrades, ...(pack.epilogue ?? [])],
    [pack],
  );
  const key = useSnap((s) =>
    nodes
      .filter(
        (u) => s.upgrades[u.id]?.state === 'available' || s.upgrades[u.id]?.state === 'affordable',
      )
      .map((u) => `${u.id}:${s.upgrades[u.id].state}`)
      .join(','),
  );
  const owned = useSnap((s) => nodes.filter((u) => s.upgrades[u.id]?.state === 'owned').length);
  const costs = useSnap((s) => s.upgrades);
  const costText = useCostText();
  if (!open) return null;
  const rows = key
    ? key.split(',').map((e) => {
        const [id, state] = e.split(':');
        return { def: nodes.find((u) => u.id === id) as UpgradeDef, state };
      })
    : [];
  return (
    <section className="cl-panel" aria-label="Research" data-testid="panel-research">
      <div className="cl-title">
        <h2 className="cl-h">Research</h2>
        <HelpButton topic="Research" lines={researchHelp} plain />
      </div>
      <hr />
      {rows.length === 0 && <div className="cl-line cl-dim">Nothing to research right now.</div>}
      {rows.map(({ def, state }) => (
        <div key={def.id} className="cl-block" data-testid={`node-${def.id}`}>
          <div className="cl-line">
            <Btn
              onClick={() => buyUpgrade(def.id)}
              disabled={state !== 'affordable'}
              testId={`research-${def.id}`}
            >
              {def.name}
            </Btn>{' '}
            <span className="cl-dim">({costText(costs[def.id]?.cost ?? []) || 'free'})</span>
          </div>
          <div className="cl-line cl-dim cl-indent">{def.description}</div>
        </div>
      ))}
      <div className="cl-line cl-dim">{owned} completed</div>
    </section>
  );
}

function Log() {
  const log = useSnap((s) => s.log);
  const lines = log.slice(-15).reverse();
  return (
    <section className="cl-panel" aria-label="Log">
      <h2 className="cl-h">Log</h2>
      <hr />
      {lines.length === 0 && <div className="cl-line cl-dim">...</div>}
      {lines.map((l, i) => (
        <div key={`${l.t}:${i}`} className="cl-line">
          &gt; {l.text}
        </div>
      ))}
    </section>
  );
}

function Column({ tabs }: { tabs: TabId[] }) {
  const panels = usePanels(tabs);
  return (
    <>
      {panels.map((p) => (
        <ClassicPanel key={p.id} panel={p} />
      ))}
    </>
  );
}

/**
 * The classic view: the same game and save as the modern view, as plain text and buttons on a
 * white page. No art, scenes or animation; panels in three columns (one on phones).
 */
export function ClassicView(_props: { engine: Engine }) {
  const overlay = useUi((s) => s.overlay);
  const confirm = useUi((s) => s.confirm);
  const announcement = useUi((s) => s.announcement);
  const { pack } = useBundle();
  // While a story event, choice or ending is open the game is paused: say so, and dim the rest.
  const paused = useSnap((s) => !!(s.pending.choice || s.pending.event || s.pending.finale));
  return (
    <div
      className="themed classic"
      style={themeVars(classicTheme)}
      data-layout="classic"
      data-pack={pack.id}
    >
      <Header />
      <ClassicWelcome />
      <Prompt />
      <main className={`cl-columns ${paused ? 'cl-paused' : ''}`} aria-hidden={paused || undefined}>
        <div className="cl-col">
          <MakeButton />
          <AdviceBar />
          <ClipRush />
          <ClassicOffer />
          <ClassicGoal />
          <Column tabs={['make']} />
        </div>
        <div className="cl-col">
          <Column tabs={['mind', 'games', 'build']} />
        </div>
        <div className="cl-col">
          <Research />
          <Log />
        </div>
      </main>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
      {overlay === 'settings' && <Settings />}
      {overlay === 'achievements' && <Achievements />}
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
      <ToastStack />
      {DebugPanel && (
        <Suspense fallback={null}>
          <DebugPanel />
        </Suspense>
      )}
    </div>
  );
}
