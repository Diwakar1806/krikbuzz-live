import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, ArrowLeft, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  variant?: 'app' | 'tab';
  // Automatically clears error state when this key changes (e.g., active tab switch)
  resetKey?: string | number;
  onReturnToLive?: () => void;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isChunkError: boolean;
}

const CHUNK_ERROR_PATTERN =
  /dynamically imported module|Loading chunk|ChunkLoadError/i;

function extractErrorInfo(error: unknown): {
  message: string;
  isChunkError: boolean;
} {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'An unexpected rendering error occurred.';
  return {
    message,
    isChunkError: CHUNK_ERROR_PATTERN.test(message),
  };
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
    isChunkError: false,
  };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const { message, isChunkError } = extractErrorInfo(error);
    return {
      hasError: true,
      message,
      isChunkError,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(
      'ErrorBoundary caught error:',
      error.message,
      info.componentStack
    );
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    // Switching tabs resets a contained tab failure so one broken view never locks the app
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: '', isChunkError: false });
    }
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: '', isChunkError: false });
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const variant = this.props.variant ?? 'tab';
    const { message, isChunkError } = this.state;

    const heading = isChunkError
      ? 'App updated — reload to fetch the latest version'
      : variant === 'app'
        ? 'Something went wrong'
        : 'This section ran into a problem';

    const description = isChunkError
      ? 'A newer version of Krikbuzz Live was deployed while this tab was open. Reloading will fetch the updated bundle.'
      : variant === 'app'
        ? 'We hit an unexpected issue while rendering Krikbuzz Live. Reloading usually resolves it cleanly.'
        : 'Other tabs and the live scoreboard are unaffected. Try again or return to the Live feed.';

    const card = (
      <div
        role="alert"
        className={`glass-card flex w-full flex-col items-center rounded-2xl border border-neon-crimson/40 text-center ${
          variant === 'app' ? 'max-w-md p-6 shadow-2xl' : 'px-5 py-10'
        }`}
      >
        <span
          className={`mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ${
            isChunkError
              ? 'bg-neon-sky/15 text-neon-sky-bright ring-neon-sky/40'
              : 'bg-neon-crimson/15 text-neon-crimson ring-neon-crimson/40'
          }`}
        >
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </span>

        <h2 className="font-display text-lg font-bold text-white">{heading}</h2>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-300">
          {description}
        </p>

        {!isChunkError && message && (
          <code className="mt-3 max-w-full overflow-x-auto rounded-lg border border-stadium-border bg-stadium-deep/85 px-3 py-1.5 font-mono text-[11px] text-rose-200">
            {message}
          </code>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {isChunkError || variant === 'app' ? (
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-neon-sky to-neon-emerald px-4 text-xs font-bold text-stadium-deep shadow-sm transition-opacity hover:opacity-90"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reload App</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-neon-sky/20 px-4 text-xs font-semibold text-neon-sky-bright ring-1 ring-neon-sky/40 transition-colors hover:bg-neon-sky/30"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Try Again</span>
              </button>
              {this.props.onReturnToLive && (
                <button
                  type="button"
                  onClick={this.props.onReturnToLive}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stadium-border bg-stadium-deep/70 px-4 text-xs font-semibold text-slate-200 transition-colors hover:border-neon-emerald/45 hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Back to Live</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );

    if (variant === 'app') {
      return (
        <div className="stadium-backdrop flex min-h-[100svh] items-center justify-center p-4 text-slate-100">
          {card}
        </div>
      );
    }

    return card;
  }
}
