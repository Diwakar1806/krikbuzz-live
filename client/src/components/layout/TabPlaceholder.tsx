import type { ComponentType } from 'react';
import {
  ArrowLeft,
  BarChart3,
  MessageSquare,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { AppTab } from '../../types/cricket';

interface TabPlaceholderProps {
  tab: Exclude<AppTab, 'live'>;
  onBackToLive: () => void;
}

const PLACEHOLDER_META: Record<
  Exclude<AppTab, 'live'>,
  {
    title: string;
    description: string;
    stageLabel: string;
    icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
    accentClass: string;
    ringClass: string;
  }
> = {
  scorecard: {
    title: 'Scorecard & Recharts Analytics',
    description:
      'Full batting and bowling tables, fall of wickets, extras breakdown, and interactive run-rate & over-by-over charts powered by deterministic server stats.',
    stageLabel: 'Arriving Next',
    icon: BarChart3,
    accentClass: 'text-neon-sky-bright bg-neon-sky/15',
    ringClass: 'ring-neon-sky/35',
  },
  predict: {
    title: 'Over Predictions & Leaderboard',
    description:
      'Call upcoming over run buckets (0–5, 6–10, 11+) before the first ball is bowled, earn 10 pts exact / 3 pts adjacent, and track the live fan leaderboard.',
    stageLabel: 'Arriving Next',
    icon: Trophy,
    accentClass: 'text-neon-gold bg-neon-amber/15',
    ringClass: 'ring-neon-amber/35',
  },
  chat: {
    title: 'Moderated Fan Chat',
    description:
      'Real-time supporter lounge broadcast over WebSockets with sliding-window rate limiting (5 msgs / 10s) and two-layer AI toxicity moderation.',
    stageLabel: 'Arriving Next',
    icon: MessageSquare,
    accentClass: 'text-neon-emerald-bright bg-neon-emerald/15',
    ringClass: 'ring-neon-emerald/35',
  },
  ask: {
    title: 'Grounded Ask the Match AI',
    description:
      'Ask natural-language questions about top scorers, overs, wickets, and chase math — answered strictly from authoritative MongoDB match stats.',
    stageLabel: 'Arriving Next',
    icon: Sparkles,
    accentClass: 'text-neon-violet-bright bg-neon-violet/15',
    ringClass: 'ring-neon-violet/35',
  },
};

export function TabPlaceholder({ tab, onBackToLive }: TabPlaceholderProps) {
  const meta = PLACEHOLDER_META[tab];
  const Icon = meta.icon;

  return (
    <section className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
      <div
        className={`mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl ring-1 ${meta.accentClass} ${meta.ringClass}`}
      >
        <Icon className="h-7 w-7" aria-hidden="true" />
      </div>
      <span className="mb-2 rounded-full border border-stadium-border bg-stadium-deep/70 px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
        {meta.stageLabel}
      </span>
      <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
        {meta.title}
      </h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
        {meta.description}
      </p>
      <button
        type="button"
        onClick={onBackToLive}
        className="mt-6 inline-flex items-center gap-2 rounded-xl border border-neon-emerald/40 bg-neon-emerald/15 px-4 py-2.5 text-sm font-semibold text-neon-emerald-bright transition-colors hover:bg-neon-emerald/25"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Live</span>
      </button>
    </section>
  );
}
