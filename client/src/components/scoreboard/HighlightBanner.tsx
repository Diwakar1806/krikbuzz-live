import type { ComponentType } from 'react';
import {
  AlertTriangle,
  Award,
  Flame,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';

export type BannerKind =
  | 'four'
  | 'six'
  | 'wicket'
  | 'innings'
  | 'result'
  | 'over_scored'
  | 'match_reset';

export interface BannerEvent {
  id: string;
  kind: BannerKind;
  title: string;
  subtitle: string;
  badge?: string;
}

interface HighlightBannerProps {
  banner: BannerEvent | null;
  onDismiss: () => void;
}

const BANNER_THEME: Record<
  BannerKind,
  {
    wrapper: string;
    badge: string;
    iconColor: string;
    icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  }
> = {
  four: {
    wrapper:
      'border-neon-emerald-bright/50 bg-gradient-to-r from-neon-emerald/20 via-stadium-card/95 to-neon-sky/15 shadow-[0_0_28px_rgba(16,185,129,0.22)]',
    badge: 'bg-neon-emerald text-stadium-deep',
    iconColor: 'text-neon-emerald-bright',
    icon: Sparkles,
  },
  six: {
    wrapper:
      'border-neon-gold/60 bg-gradient-to-r from-neon-amber/24 via-stadium-card/95 to-orange-500/15 shadow-[0_0_30px_rgba(245,158,11,0.26)]',
    badge: 'bg-neon-amber text-stadium-deep',
    iconColor: 'text-neon-gold',
    icon: Flame,
  },
  wicket: {
    wrapper:
      'border-neon-crimson/60 bg-gradient-to-r from-neon-crimson/24 via-stadium-card/95 to-rose-900/20 shadow-[0_0_30px_rgba(244,63,94,0.26)]',
    badge: 'bg-neon-crimson text-white',
    iconColor: 'text-neon-crimson',
    icon: AlertTriangle,
  },
  innings: {
    wrapper:
      'border-neon-violet-bright/50 bg-gradient-to-r from-neon-violet/22 via-stadium-card/95 to-stadium-elevated/90 shadow-[0_0_24px_rgba(139,92,246,0.2)]',
    badge: 'bg-neon-violet text-white',
    iconColor: 'text-neon-violet-bright',
    icon: ShieldCheck,
  },
  result: {
    wrapper:
      'border-neon-gold/60 bg-gradient-to-r from-neon-amber/22 via-stadium-card/95 to-neon-emerald/15 shadow-[0_0_30px_rgba(251,191,36,0.24)]',
    badge: 'bg-neon-gold text-stadium-deep',
    iconColor: 'text-neon-gold',
    icon: Trophy,
  },
  over_scored: {
    wrapper:
      'border-neon-sky-bright/45 bg-gradient-to-r from-neon-sky/18 via-stadium-card/95 to-stadium-elevated/90 shadow-[0_0_22px_rgba(14,165,233,0.18)]',
    badge: 'bg-neon-sky text-stadium-deep',
    iconColor: 'text-neon-sky-bright',
    icon: Award,
  },
  match_reset: {
    wrapper:
      'border-neon-emerald/45 bg-gradient-to-r from-neon-emerald/18 via-stadium-card/95 to-neon-sky/18 shadow-[0_0_22px_rgba(16,185,129,0.18)]',
    badge: 'bg-neon-emerald-bright text-stadium-deep',
    iconColor: 'text-neon-emerald-bright',
    icon: RefreshCw,
  },
};

export function HighlightBanner({ banner, onDismiss }: HighlightBannerProps) {
  if (!banner) {
    return null;
  }

  const theme = BANNER_THEME[banner.kind];
  const Icon = theme.icon;

  return (
    <div
      key={banner.id}
      role="status"
      aria-live="polite"
      className={`animate-banner-enter flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 backdrop-blur-md ${theme.wrapper}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stadium-deep/65 ${theme.iconColor}`}
        >
          <Icon className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-sm font-bold text-white sm:text-base">
              {banner.title}
            </p>
            {banner.badge && (
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${theme.badge}`}
              >
                {banner.badge}
              </span>
            )}
          </div>
          <p className="truncate text-xs text-slate-200">{banner.subtitle}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss highlight banner"
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-stadium-deep/50 hover:text-white"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
