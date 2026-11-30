import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  error: Error | null;
  stack: string;
  copied: boolean;
}

/** Catches render errors and shows a readable screen with "Copy report" and "Reload". */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, stack: '', copied: false };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(_error: Error, info: ErrorInfo): void {
    this.setState({ stack: info.componentStack ?? '' });
  }

  private report(): string {
    const { error, stack } = this.state;
    return [
      `IdleClips error report`,
      `Page: ${window.location.hash || '#/'}`,
      `Agent: ${navigator.userAgent}`,
      `Error: ${error?.message ?? 'unknown'}`,
      error?.stack ?? '',
      stack,
    ].join('\n');
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main
        className="mx-auto flex min-h-full max-w-xl flex-col justify-center gap-4 p-6"
        role="alert"
      >
        <h1 className="font-heading text-2xl font-semibold text-danger">Something broke.</h1>
        <p className="text-sm text-dim">
          Your save is stored in this browser and was not touched. Reloading usually fixes it. If it
          keeps happening, copy the report and send it along.
        </p>
        <pre className="num max-h-40 overflow-auto rounded-theme border border-line bg-panel p-3 text-xs text-ink">
          {this.state.error.message}
        </pre>
        <div className="flex gap-3">
          <button
            type="button"
            className="min-h-[44px] rounded-theme border border-line px-4 text-sm text-ink"
            onClick={() => {
              void navigator.clipboard?.writeText(this.report()).then(
                () => this.setState({ copied: true }),
                () => undefined,
              );
            }}
          >
            {this.state.copied ? 'Copied' : 'Copy report'}
          </button>
          <button
            type="button"
            className="min-h-[44px] rounded-theme border border-accent px-4 text-sm font-bold text-accent"
            onClick={() => window.location.reload()}
          >
            Reload
          </button>
        </div>
      </main>
    );
  }
}
