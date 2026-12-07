import { formatDuration } from '../../engine/decimal';
import type { OfflineSummary } from '../../engine/offline';
import { resourceKind, useBundle, useFormat } from '../hooks';
import { useUi } from '../store';

const close = () => useUi.setState({ welcome: null });

/** The lines of a welcome-back summary, shared by both views. */
export function useWelcomeLines(summary: OfflineSummary): string[] {
  const { pack } = useBundle();
  const format = useFormat();
  const lines: string[] = [];
  if (summary.played < summary.away && !summary.capped)
    lines.push(`${formatDuration(summary.played)} of it played back.`);
  for (const g of summary.gains) {
    const def = pack.resources.find((r) => r.id === g.resource);
    const kind = resourceKind(def);
    const before = format(g.before, kind);
    const after = format(g.after, kind);
    // Skip gains too small to show at this number format.
    if (before !== after) lines.push(`${g.name}: ${before} → ${after}`);
  }
  if (summary.stalledAt !== null)
    lines.push(
      summary.stalledAt < 60
        ? 'Nothing grew while you were away. Machines, with their inputs kept stocked, keep working when you are gone.'
        : `Growth stopped ${formatDuration(summary.stalledAt)} in, probably when an input ran out. Automate it to keep going while you are away.`,
    );
  if (summary.actTo > summary.actFrom) {
    const act = pack.acts.find((a) => a.id === summary.actTo);
    lines.push(`A new act began: ${act?.name ?? summary.actTo}.`);
  }
  for (const a of summary.achievements) lines.push(`Achievement: ${a}`);
  if (summary.capped)
    lines.push(
      `Only the last ${formatDuration(summary.played)} counted; longer breaks are capped.`,
    );
  if (summary.waiting) lines.push('Something happened that needs you. The game paused for it.');
  return lines;
}

/** Shown once after loading when time away was played back. */
export function WelcomeBack() {
  const summary = useUi((s) => s.welcome);
  if (!summary) return null;
  return <WelcomeDialog summary={summary} />;
}

function WelcomeDialog({ summary }: { summary: OfflineSummary }) {
  const lines = useWelcomeLines(summary);
  return (
    <div
      className="fixed inset-0 z-[55] flex items-center justify-center bg-[var(--scrim)] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      data-testid="welcome-back"
    >
      <div className="w-full max-w-md rounded-theme border border-line bg-panel p-5 shadow-lg">
        <h2 id="welcome-title" className="font-heading text-lg font-semibold text-ink">
          While you were away
        </h2>
        <p className="mt-1 text-sm text-dim">{formatDuration(summary.away)} away.</p>
        <ul className="num mt-3 flex flex-col gap-1 text-sm text-ink">
          {lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        <button
          type="button"
          autoFocus
          onClick={close}
          data-testid="welcome-continue"
          className="mt-4 min-h-[44px] w-full rounded-theme border border-accent bg-raised px-4 font-heading font-semibold uppercase tracking-widest text-accent"
        >
          Continue
        </button>
      </div>
    </div>
  );
}

/** Classic view: the same summary as a text box. */
export function ClassicWelcome() {
  const summary = useUi((s) => s.welcome);
  if (!summary) return null;
  return <ClassicWelcomeBox summary={summary} />;
}

function ClassicWelcomeBox({ summary }: { summary: OfflineSummary }) {
  const lines = useWelcomeLines(summary);
  return (
    <section
      className="cl-prompt"
      role="dialog"
      aria-label="While you were away"
      data-testid="welcome-back"
    >
      <h2 className="cl-h">While you were away ({formatDuration(summary.away)})</h2>
      {lines.map((l) => (
        <div key={l} className="cl-line">
          {l}
        </div>
      ))}
      <button type="button" className="cl-btn" onClick={close} data-testid="welcome-continue">
        Continue
      </button>
    </section>
  );
}
