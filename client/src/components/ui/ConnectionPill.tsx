import { RefreshCw, WifiOff } from 'lucide-react';
import type { ConnectionState } from '../../types/cricket';

interface ConnectionPillProps {
  state: ConnectionState;
  replayedCount: number;
  reconnectAttempt: number;
  onReconnect: () => void;
  compact?: boolean;
}

const STATE_TOOLTIP: Record<ConnectionState, string> = {
  connecting: 'Connecting to live match WebSocket stream…',
  replaying: 'Replaying missed deliveries in sequence order…',
  live: 'Connected to real-time match stream',
  reconnecting: 'Connection lost — retrying with exponential backoff',
  offline: 'Browser appears offline — updates will resume when online',
};

export function ConnectionPill({
  state,
  replayedCount,
  reconnectAttempt,
  onReconnect,
  compact = false,
}: ConnectionPillProps) {
  const pillStyle =
    state === 'live'
      ? 'bg-neon-emerald/15 text-neon-emerald-bright ring-neon-emerald/40'
      : state === 'replaying'
        ? 'bg-neon-sky/15 text-neon-sky-bright ring-neon-sky/40'
        : state === 'reconnecting'
          ? 'bg-neon-amber/15 text-neon-gold ring-neon-amber/40'
          : state === 'offline'
            ? 'bg-neon-crimson/15 text-neon-crimson ring-neon-crimson/40'
            : 'bg-slate-700/40 text-slate-200 ring-slate-500/40';

  const label =
    state === 'live'
      ? 'Live'
      : state === 'replaying'
        ? 'Syncing'
        : state === 'reconnecting'
          ? reconnectAttempt > 0
            ? `Retry #${reconnectAttempt}`
            : 'Reconnecting'
          : state === 'offline'
            ? 'Offline'
            : 'Connecting';

  return (
    <div className="inline-flex items-center gap-1.5">
      <span
        role="status"
        aria-live="polite"
        title={STATE_TOOLTIP[state]}
        className={`inline-flex items-center gap-1.5 rounded-full ring-1 ${pillStyle} ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs'
        } font-semibold whitespace-nowrap`}
      >
        {state === 'live' && (
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="animate-live-pulse absolute inline-flex h-full w-full rounded-full bg-neon-emerald-bright" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-neon-emerald-bright" />
          </span>
        )}
        {state === 'replaying' && (
          <RefreshCw
            className="h-3 w-3 animate-spin text-neon-sky-bright"
            aria-hidden="true"
          />
        )}
        {state === 'connecting' && (
          <span
            className="h-2 w-2 animate-pulse rounded-full bg-slate-300"
            aria-hidden="true"
          />
        )}
        {state === 'reconnecting' && (
          <RefreshCw
            className="h-3 w-3 animate-spin text-neon-gold"
            aria-hidden="true"
          />
        )}
        {state === 'offline' && (
          <WifiOff className="h-3 w-3" aria-hidden="true" />
        )}

        <span>{label}</span>

        {state === 'replaying' && replayedCount > 0 && (
          <span className="tabular-nums-strict rounded-full bg-neon-sky/25 px-1.5 py-0.5 font-mono text-[10px] leading-none text-white">
            +{replayedCount}
          </span>
        )}
      </span>

      {state !== 'connecting' && (
        <button
          type="button"
          onClick={onReconnect}
          aria-label="Reconnect live stream"
          title="Reconnect live stream"
          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-stadium-border bg-stadium-deep/60 text-slate-300 transition-colors hover:border-neon-sky/50 hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
