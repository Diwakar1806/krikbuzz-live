import { useState } from 'react';
import { CheckCircle2, Loader2, Play, Shield } from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { useSimulateBallMutation } from '../../hooks/useCricketQueries';
import { ApiError } from '../../lib/api';
import type { MatchStatus } from '../../types/cricket';

interface AdminControlBarProps {
  matchId: string;
  matchStatus: MatchStatus | null;
}

export function AdminControlBar({
  matchId,
  matchStatus,
}: AdminControlBarProps) {
  const { isAdmin } = useAuth();
  const simulateMutation = useSimulateBallMutation(matchId);
  const [lastResultLabel, setLastResultLabel] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isAdmin) {
    return null;
  }

  const handleSimulate = async () => {
    setErrorMsg(null);
    try {
      const res = await simulateMutation.mutateAsync();
      if (res.ball) {
        setLastResultLabel(`Bowled #${res.ball.seq} · ${res.ball.overLabel}`);
      } else {
        setLastResultLabel(`Cycle #${res.match.cycle} started`);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.error);
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Failed to trigger delivery.');
      }
    }
  };

  return (
    <section
      aria-label="Admin simulation controls"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neon-amber/35 bg-neon-amber/10 px-4 py-3"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neon-amber/20 text-neon-gold">
          <Shield className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-wide text-neon-gold uppercase">
            Admin Controls
          </p>
          <p className="text-[11px] text-amber-100/80">
            Auto-simulator runs continuously — trigger an instant delivery anytime.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {lastResultLabel && !errorMsg && (
          <span className="inline-flex items-center gap-1 rounded-full bg-stadium-deep/70 px-2.5 py-1 font-mono text-[11px] text-neon-emerald-bright ring-1 ring-neon-emerald/35 tabular-nums-strict">
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            {lastResultLabel}
          </span>
        )}

        {errorMsg && (
          <span
            role="alert"
            className="rounded-full bg-neon-crimson/15 px-2.5 py-1 text-[11px] font-medium text-rose-200 ring-1 ring-neon-crimson/40"
          >
            {errorMsg}
          </span>
        )}

        <button
          type="button"
          onClick={handleSimulate}
          disabled={simulateMutation.isPending}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-neon-amber to-neon-gold px-3.5 py-2 text-xs font-bold text-stadium-deep shadow-sm transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {simulateMutation.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>
            {matchStatus === 'completed' ? 'Start Next Cycle' : 'Bowl Next Ball'}
          </span>
        </button>
      </div>
    </section>
  );
}
