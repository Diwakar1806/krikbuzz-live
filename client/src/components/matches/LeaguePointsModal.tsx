import { useEffect, useId, useRef } from 'react';
import { Trophy, X } from 'lucide-react';
import type { FormResult, LeagueInfo } from '../../data/cricketHubData';
import type { BallType } from '../../types/cricket';
import { CricketBallBadge } from '../ui/CricketBallBadge';

interface LeaguePointsModalProps {
  league: LeagueInfo | null;
  onClose: () => void;
}

const BALL_LABEL: Record<BallType, { label: string; badgeClass: string }> = {
  white: {
    label: 'White Ball',
    badgeClass: 'border-slate-300/35 bg-white/10 text-slate-100',
  },
  red: {
    label: 'Red Ball',
    badgeClass: 'border-red-400/40 bg-red-500/15 text-red-200',
  },
  pink: {
    label: 'Pink Ball',
    badgeClass: 'border-pink-400/45 bg-pink-500/15 text-pink-200',
  },
};

const TEAM_GRADIENT: Record<string, string> = {
  MM: 'from-neon-sky to-blue-600',
  CC: 'from-neon-amber to-orange-500',
  DD: 'from-red-500 to-rose-700',
  BB: 'from-violet-500 to-indigo-600',
  KK: 'from-purple-500 to-fuchsia-600',
  HH: 'from-orange-400 to-amber-600',
  IND: 'from-blue-500 to-sky-400',
  AUS: 'from-amber-400 to-yellow-600',
  SA: 'from-emerald-500 to-green-700',
  ENG: 'from-rose-500 to-blue-700',
  NZ: 'from-slate-500 to-slate-800',
  PAK: 'from-emerald-600 to-teal-800',
  MMW: 'from-sky-400 to-cyan-600',
  BBW: 'from-fuchsia-500 to-violet-600',
  DDW: 'from-rose-500 to-red-600',
  UPW: 'from-amber-400 to-purple-600',
  GGW: 'from-orange-400 to-amber-600',
  INDW: 'from-sky-500 to-blue-600',
  AUSW: 'from-yellow-400 to-emerald-600',
  ENGW: 'from-pink-500 to-indigo-600',
  SAW: 'from-emerald-500 to-lime-600',
};

const FORM_STYLE: Record<FormResult, string> = {
  W: 'border-neon-emerald/50 bg-neon-emerald/18 text-neon-emerald-bright',
  L: 'border-neon-crimson/45 bg-neon-crimson/15 text-rose-300',
  NR: 'border-slate-500/45 bg-slate-700/40 text-slate-300',
};

export function LeaguePointsModal({ league, onClose }: LeaguePointsModalProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!league) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [league, onClose]);

  if (!league) return null;

  const ballMeta = BALL_LABEL[league.ballType];
  const categoryLabel = league.category === 'women' ? "Women's" : "Men's";
  const categoryClass =
    league.category === 'women'
      ? 'border-pink-400/45 bg-pink-500/15 text-pink-200'
      : 'border-neon-sky/45 bg-neon-sky/15 text-neon-sky-bright';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stadium-deep/80 p-3 backdrop-blur-sm sm:p-5"
    >
      {/* Backdrop click target */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close points table overlay"
        className="absolute inset-0 cursor-default bg-transparent"
      />

      <div className="glass-card relative flex max-h-[90svh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-stadium-border shadow-[0_24px_80px_rgba(2,6,23,0.85)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-stadium-border/80 bg-stadium-deep/55 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            <div className="hidden shrink-0 sm:block">
              <CricketBallBadge
                size="sm"
                variant={league.ballType}
                title={`${league.format} · ${ballMeta.label}`}
              />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${categoryClass}`}
                >
                  {categoryLabel}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${ballMeta.badgeClass}`}
                >
                  <span>{league.format}</span>
                  <span>·</span>
                  <span>{ballMeta.label}</span>
                </span>
                {league.drsReviewsPerInnings > 0 && (
                  <span className="rounded-full border border-emerald-400/45 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                    DRS · {league.drsReviewsPerInnings}/inn
                  </span>
                )}
              </div>

              <h2
                id={titleId}
                className="mt-1.5 font-display text-lg font-bold tracking-tight text-white sm:text-xl"
              >
                {league.name}
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                {league.season} · {league.stage}
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close points table"
            className="inline-flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl border border-stadium-border bg-stadium-card/85 text-slate-200 transition-colors hover:border-neon-crimson/55 hover:bg-neon-crimson/15 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Points Table */}
        <div className="overflow-y-auto px-4 py-4 sm:px-6">
          <div className="overflow-x-auto rounded-xl border border-stadium-border/80 bg-stadium-deep/45">
            <table className="w-full min-w-[620px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-stadium-border/80 bg-stadium-card/75 font-mono text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  <th className="py-3 pr-2 pl-4 text-center">#</th>
                  <th className="px-3 py-3">Team</th>
                  <th className="px-2 py-3 text-center">M</th>
                  <th className="px-2 py-3 text-center">W</th>
                  <th className="px-2 py-3 text-center">L</th>
                  <th className="px-2 py-3 text-center">NR</th>
                  <th className="px-3 py-3 text-center text-neon-emerald-bright">
                    Pts
                  </th>
                  <th className="px-3 py-3 text-right">NRR</th>
                  <th className="py-3 pr-4 pl-3 text-right">Last 5</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stadium-border/50">
                {league.standings.map((row) => {
                  const qualified = row.pos <= league.qualifyTop;
                  const gradient =
                    TEAM_GRADIENT[row.shortName.toUpperCase()] ??
                    'from-neon-emerald to-neon-sky';
                  const isPositiveNrr = row.nrr.startsWith('+');

                  return (
                    <tr
                      key={row.shortName}
                      className={`transition-colors hover:bg-stadium-elevated/45 ${
                        qualified ? 'bg-neon-emerald/[0.04]' : ''
                      }`}
                    >
                      <td
                        className={`relative py-3 pr-2 pl-4 text-center font-mono font-bold tabular-nums-strict ${
                          qualified ? 'text-neon-emerald-bright' : 'text-slate-400'
                        }`}
                      >
                        {qualified && (
                          <span
                            aria-hidden="true"
                            className="absolute top-1.5 bottom-1.5 left-0 w-1 rounded-r bg-neon-emerald-bright"
                          />
                        )}
                        {row.pos}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`inline-flex h-7 w-9 shrink-0 items-center justify-center rounded-md bg-gradient-to-br font-display text-[10px] font-bold text-white shadow-sm ${gradient}`}
                          >
                            {row.shortName}
                          </span>
                          <span className="truncate font-semibold text-white">
                            {row.team}
                          </span>
                        </div>
                      </td>
                      <td className="px-2 py-3 text-center font-mono text-slate-300 tabular-nums-strict">
                        {row.played}
                      </td>
                      <td className="px-2 py-3 text-center font-mono text-slate-200 tabular-nums-strict">
                        {row.won}
                      </td>
                      <td className="px-2 py-3 text-center font-mono text-slate-300 tabular-nums-strict">
                        {row.lost}
                      </td>
                      <td className="px-2 py-3 text-center font-mono text-slate-400 tabular-nums-strict">
                        {row.nr}
                      </td>
                      <td className="px-3 py-3 text-center font-mono text-sm font-bold text-neon-emerald-bright tabular-nums-strict">
                        {row.points}
                      </td>
                      <td
                        className={`px-3 py-3 text-right font-mono tabular-nums-strict ${
                          isPositiveNrr ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {row.nrr}
                      </td>
                      <td className="py-3 pr-4 pl-3">
                        <div className="flex items-center justify-end gap-1">
                          {row.form.map((result, idx) => (
                            <span
                              key={`${row.shortName}-${idx}`}
                              className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded border px-1 font-mono text-[9px] font-bold ${FORM_STYLE[result]}`}
                            >
                              {result}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer Legend & Mobile Close Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stadium-border/80 bg-stadium-deep/55 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-1.5 rounded-sm bg-neon-emerald-bright"
                aria-hidden="true"
              />
              <Trophy
                className="h-3.5 w-3.5 text-neon-gold"
                aria-hidden="true"
              />
              <span>
                Top <strong className="text-white">{league.qualifyTop}</strong>{' '}
                qualify for playoffs
              </span>
            </span>
            {league.pointsNote && (
              <span className="text-slate-400">· {league.pointsNote}</span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-stadium-border bg-stadium-card px-4 text-xs font-semibold text-slate-200 transition-colors hover:border-neon-sky/45 hover:text-white"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
