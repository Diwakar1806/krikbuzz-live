import { useId, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  BarChart3,
  CalendarClock,
  CloudSun,
  Coins,
  Flame,
  Heart,
  MapPin,
  MessageSquare,
  Send,
  Shield,
  Sparkles,
  TrendingUp,
  Trophy,
  UserRound,
  Users,
} from 'lucide-react';
import type {
  UpcomingDiscussionComment,
  UpcomingMatchItem,
} from '../../data/cricketHubData';
import type { AuthUser, BallType, MatchCategory } from '../../types/cricket';
import { CricketBallBadge } from '../ui/CricketBallBadge';

interface UpcomingMatchPageProps {
  match: UpcomingMatchItem | undefined;
  user: AuthUser | null;
  onBack: () => void;
}

type JumpSectionId =
  | 'preview-overview'
  | 'preview-h2h'
  | 'preview-critics'
  | 'preview-discussion';

const MAX_COMMENT_LENGTH = 300;

const QUICK_JUMP_ITEMS: readonly { id: JumpSectionId; label: string }[] = [
  { id: 'preview-overview', label: 'Overview' },
  { id: 'preview-h2h', label: 'Head-to-Head' },
  { id: 'preview-critics', label: 'Critics Win %' },
  { id: 'preview-discussion', label: 'Discussion' },
];

const BALL_META: Record<BallType, { label: string; badgeClass: string }> = {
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

const CATEGORY_META: Record<
  MatchCategory,
  { label: string; className: string }
> = {
  men: {
    label: "Men's",
    className: 'border-neon-sky/40 bg-neon-sky/12 text-neon-sky-bright',
  },
  women: {
    label: "Women's",
    className: 'border-pink-400/45 bg-pink-500/14 text-pink-200',
  },
};

const TEAM_GRADIENTS: Record<string, string> = {
  MM: 'from-neon-sky to-blue-600',
  CC: 'from-neon-amber to-orange-500',
  DD: 'from-red-500 to-rose-700',
  BB: 'from-violet-500 to-indigo-600',
  KK: 'from-purple-500 to-fuchsia-600',
  HH: 'from-orange-400 to-amber-600',
  MMW: 'from-sky-400 to-cyan-600',
  BBW: 'from-fuchsia-500 to-violet-600',
  DDW: 'from-rose-500 to-red-600',
  UPW: 'from-amber-400 to-purple-600',
  IND: 'from-blue-500 to-sky-400',
  AUS: 'from-amber-400 to-yellow-600',
  SA: 'from-emerald-500 to-green-700',
  INDW: 'from-sky-500 to-blue-600',
  AUSW: 'from-yellow-400 to-emerald-600',
  ENGW: 'from-pink-500 to-indigo-600',
};

function teamGradient(shortName: string): string {
  return (
    TEAM_GRADIENTS[shortName.toUpperCase()] ?? 'from-neon-emerald to-neon-sky'
  );
}

function getStorageKey(matchId: string): string {
  return `krikbuzz_upcoming_discussion_${matchId}`;
}

function isStoredComment(value: unknown): value is UpcomingDiscussionComment {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.author === 'string' &&
    typeof candidate.handle === 'string' &&
    typeof candidate.timeAgo === 'string' &&
    typeof candidate.text === 'string' &&
    typeof candidate.likes === 'number'
  );
}

function readStoredComments(matchId: string): UpcomingDiscussionComment[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(matchId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isStoredComment);
  } catch {
    return [];
  }
}

function saveStoredComments(
  matchId: string,
  comments: UpcomingDiscussionComment[]
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getStorageKey(matchId),
      JSON.stringify(comments)
    );
  } catch {
    // Ignore storage quota or private-mode restrictions cleanly
  }
}

function buildHandle(author: string): string {
  const slug = author
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 18);
  return `@${slug || 'cricketfan'}`;
}

function getInitials(name: string): string {
  const parts = name
    .replace(/\([^)]*\)/g, '')
    .trim()
    .split(/\s+/);
  if (parts.length <= 1) return (parts[0] ?? 'CF').slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function RatingMeter({
  label,
  value,
  barClass,
}: {
  label: string;
  value: 1 | 2 | 3 | 4 | 5;
  barClass: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-slate-300">{label}</span>
        <span className="font-mono font-bold text-slate-100 tabular-nums-strict">
          {value}/5
        </span>
      </div>
      <div
        role="img"
        aria-label={`${label} rating ${value} out of 5`}
        className="grid grid-cols-5 gap-1.5"
      >
        {[1, 2, 3, 4, 5].map((step) => (
          <span
            key={step}
            className={`h-2 rounded-full transition-colors ${
              step <= value ? barClass : 'bg-stadium-elevated/90'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

function ProbabilitySplitBar({
  teamAShort,
  teamBShort,
  teamAPct,
  teamBPct,
  drawPct,
  heightClass = 'h-3',
}: {
  teamAShort: string;
  teamBShort: string;
  teamAPct: number;
  teamBPct: number;
  drawPct?: number;
  heightClass?: string;
}) {
  const hasDraw = typeof drawPct === 'number' && drawPct > 0;
  const label = hasDraw
    ? `${teamAShort} ${teamAPct}%, Draw ${drawPct}%, ${teamBShort} ${teamBPct}%`
    : `${teamAShort} ${teamAPct}%, ${teamBShort} ${teamBPct}%`;

  return (
    <div
      role="img"
      aria-label={label}
      className={`flex w-full overflow-hidden rounded-full bg-stadium-elevated ${heightClass}`}
    >
      <div
        className="h-full bg-gradient-to-r from-neon-sky to-blue-500 transition-all duration-500"
        style={{ width: `${teamAPct}%` }}
      />
      {hasDraw && (
        <div
          className="h-full bg-gradient-to-r from-slate-500 to-slate-400 transition-all duration-500"
          style={{ width: `${drawPct}%` }}
        />
      )}
      <div
        className="h-full bg-gradient-to-r from-emerald-500 to-neon-emerald-bright transition-all duration-500"
        style={{ width: `${teamBPct}%` }}
      />
    </div>
  );
}

function renderPlayerLine(player: string, index: number) {
  const isCaptain = /\(c\)/i.test(player);
  const isKeeper = /\(wk\)/i.test(player);
  const cleanName = player.replace(/\s*\((c|wk|c\s*&\s*wk)\)/gi, '').trim();

  return (
    <li
      key={`${index}-${player}`}
      className="flex items-center justify-between gap-2 rounded-xl border border-stadium-border/70 bg-stadium-deep/55 px-3 py-2 text-xs"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="w-5 shrink-0 font-mono text-[11px] font-bold text-slate-500 tabular-nums-strict">
          {String(index + 1).padStart(2, '0')}
        </span>
        <span className="truncate font-semibold text-slate-100">
          {cleanName}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {isCaptain && (
          <span className="rounded border border-neon-gold/45 bg-neon-amber/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-neon-gold">
            C
          </span>
        )}
        {isKeeper && (
          <span className="rounded border border-neon-sky/45 bg-neon-sky/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-neon-sky-bright">
            WK
          </span>
        )}
      </div>
    </li>
  );
}

export function UpcomingMatchPage({
  match,
  user,
  onBack,
}: UpcomingMatchPageProps) {
  const composerId = useId();
  const [xiTab, setXiTab] = useState<'A' | 'B'>('A');
  const [upvotedTopics, setUpvotedTopics] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const [likedComments, setLikedComments] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const [userComments, setUserComments] = useState<UpcomingDiscussionComment[]>(
    () => (match ? readStoredComments(match.id) : [])
  );
  const [draft, setDraft] = useState('');
  const [postNotice, setPostNotice] = useState<string | null>(null);
  const [postError, setPostError] = useState<string | null>(null);

  const allComments = useMemo(() => {
    if (!match) return [];
    return [...userComments, ...match.discussion.initialComments];
  }, [match, userComments]);

  if (!match) {
    return (
      <section
        aria-label="Upcoming match not found"
        className="glass-card mx-auto flex w-full max-w-xl flex-col items-center justify-center rounded-2xl px-6 py-14 text-center"
      >
        <CalendarClock
          className="mb-3 h-9 w-9 text-neon-sky-bright"
          aria-hidden="true"
        />
        <h1 className="font-display text-xl font-bold text-white">
          Match not found
        </h1>
        <p className="mt-1.5 text-xs text-slate-400">
          This upcoming fixture preview is unavailable or the link may be out of
          date.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-neon-sky to-neon-emerald px-4 text-xs font-bold text-stadium-deep shadow-sm transition-transform hover:-translate-y-0.5"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Matches</span>
        </button>
      </section>
    );
  }

  const [teamA, teamB] = match.teams;
  const ballMeta = BALL_META[match.ballType];
  const catMeta = CATEGORY_META[match.category];
  const { overview, headToHead, criticsWinProbability, discussion } = match;
  const hasDrawPct =
    typeof criticsWinProbability.drawPct === 'number' &&
    criticsWinProbability.drawPct > 0;

  const h2hTotal = Math.max(1, headToHead.totalPlayed);
  const h2hTeamAPct = Math.round((headToHead.teamAWins / h2hTotal) * 100);
  const h2hDrawPct = Math.round((headToHead.drawsOrNR / h2hTotal) * 100);
  const h2hTeamBPct = Math.max(0, 100 - h2hTeamAPct - h2hDrawPct);

  const handleJump = (sectionId: JumpSectionId) => {
    const el = document.getElementById(sectionId);
    if (!el) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  const toggleTopicVote = (topicId: string) => {
    setUpvotedTopics((prev) => {
      const next = new Set(prev);
      if (next.has(topicId)) {
        next.delete(topicId);
      } else {
        next.add(topicId);
      }
      return next;
    });
  };

  const toggleCommentLike = (commentId: string) => {
    setLikedComments((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) {
        next.delete(commentId);
      } else {
        next.add(commentId);
      }
      return next;
    });
  };

  const handlePostComment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) {
      setPostError('Write a short pre-match take before posting.');
      setPostNotice(null);
      return;
    }
    if (cleaned.length > MAX_COMMENT_LENGTH) {
      setPostError(`Keep comments under ${MAX_COMMENT_LENGTH} characters.`);
      setPostNotice(null);
      return;
    }

    const author = user?.name?.trim() || 'Cricket Fan';
    const newComment: UpcomingDiscussionComment = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      author,
      handle: buildHandle(author),
      badge: user ? (user.role === 'admin' ? 'Admin' : 'Fan') : 'Guest',
      timeAgo: 'Just now',
      text: cleaned,
      likes: 0,
    };

    const nextComments = [newComment, ...userComments];
    setUserComments(nextComments);
    saveStoredComments(match.id, nextComments);
    setDraft('');
    setPostError(null);
    setPostNotice('Your comment is live in this match preview thread.');
  };

  const remainingChars = MAX_COMMENT_LENGTH - draft.length;

  return (
    <div className="flex w-full flex-col gap-5 pb-8">
      {/* Top Preview Navigation Bar */}
      <nav
        aria-label="Match preview navigation"
        className="flex flex-wrap items-center justify-between gap-2.5"
      >
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stadium-border bg-stadium-card/80 px-3.5 text-xs font-semibold text-slate-100 transition-colors hover:border-neon-sky/50 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>All Matches</span>
        </button>

        <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto pb-0.5">
          {QUICK_JUMP_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleJump(item.id)}
              className="inline-flex min-h-[36px] shrink-0 items-center rounded-full border border-stadium-border bg-stadium-deep/70 px-3.5 text-xs font-semibold text-slate-300 transition-colors hover:border-neon-emerald-bright/50 hover:bg-neon-emerald/12 hover:text-white"
            >
              {item.label}
            </button>
          ))}
        </div>
      </nav>

      {/* Hero Header Card */}
      <header className="glass-card relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/4 h-52 w-52 rounded-full bg-neon-sky/12 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -bottom-24 h-52 w-52 rounded-full bg-neon-emerald/12 blur-3xl"
        />

        <div className="relative flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-neon-sky-bright/50 bg-neon-sky/16 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-neon-sky-bright">
                <CalendarClock className="h-3 w-3" aria-hidden="true" />
                UPCOMING
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${catMeta.className}`}
              >
                {catMeta.label}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ballMeta.badgeClass}`}
              >
                {match.format} · {ballMeta.label}
              </span>
              <span className="text-xs font-semibold text-slate-300">
                {match.series}
              </span>
            </div>

            <CricketBallBadge
              size="md"
              variant={match.ballType}
              spinning={false}
              title={`${match.format} · ${ballMeta.label}`}
            />
          </div>

          <h1 className="sr-only">{match.title} — Match Preview</h1>

          <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            <div className="flex items-center gap-3.5 rounded-2xl border border-stadium-border/80 bg-stadium-deep/60 p-4">
              <span
                className={`inline-flex h-14 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br font-display text-lg font-extrabold text-white shadow-lg ${teamGradient(teamA.shortName)}`}
              >
                {teamA.shortName}
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-extrabold text-white sm:text-xl">
                  {teamA.name}
                </p>
                <p className="font-mono text-xs text-neon-sky-bright">
                  Critics Win %: {criticsWinProbability.teamAPct}%
                </p>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center gap-1.5">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-stadium-border bg-stadium-card font-mono text-xs font-extrabold tracking-widest text-slate-300">
                VS
              </span>
              <span className="rounded-full border border-neon-amber/40 bg-neon-amber/12 px-2.5 py-0.5 font-mono text-[10px] font-bold text-neon-gold">
                {match.countdownBadge}
              </span>
            </div>

            <div className="flex items-center justify-end gap-3.5 rounded-2xl border border-stadium-border/80 bg-stadium-deep/60 p-4 text-right">
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-extrabold text-white sm:text-xl">
                  {teamB.name}
                </p>
                <p className="font-mono text-xs text-neon-emerald-bright">
                  Critics Win %: {criticsWinProbability.teamBPct}%
                </p>
              </div>
              <span
                className={`inline-flex h-14 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br font-display text-lg font-extrabold text-white shadow-lg ${teamGradient(teamB.shortName)}`}
              >
                {teamB.shortName}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-stadium-border/75 pt-3.5 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-stadium-border/70 bg-stadium-deep/60 px-3 py-1.5 font-semibold text-white">
              <CalendarClock
                className="h-3.5 w-3.5 text-neon-sky-bright"
                aria-hidden="true"
              />
              <span>{match.startLabel}</span>
            </span>

            <span className="inline-flex min-w-0 items-center gap-1.5 text-slate-300">
              <MapPin
                className="h-3.5 w-3.5 shrink-0 text-neon-emerald-bright"
                aria-hidden="true"
              />
              <span className="truncate">{match.venue}</span>
            </span>
          </div>
        </div>
      </header>

      {/* Section 1: Match Overview */}
      <section
        id="preview-overview"
        aria-labelledby="heading-overview"
        className="scroll-mt-24 flex flex-col gap-4"
      >
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-neon-sky/16 text-neon-sky-bright">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="heading-overview"
              className="font-display text-lg font-extrabold text-white"
            >
              Match Overview
            </h2>
            <p className="text-[11px] text-slate-400">
              Venue conditions, toss trends, key battles, and probable XIs
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Left Column: Narrative + Pitch + Conditions */}
          <div className="glass-card flex flex-col gap-4 rounded-2xl p-4 sm:p-5">
            <p className="text-sm leading-relaxed text-slate-200">
              {overview.summary}
            </p>

            <div className="rounded-xl border border-stadium-border/75 bg-stadium-deep/60 p-4">
              <p className="font-mono text-[10px] font-bold tracking-wider text-neon-emerald-bright uppercase">
                Pitch Report
              </p>
              <p className="mt-1 text-sm font-semibold text-white">
                {overview.pitchType}
              </p>

              <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <RatingMeter
                  label="Pace Assistance"
                  value={overview.paceRating}
                  barClass="bg-gradient-to-r from-neon-sky to-cyan-400"
                />
                <RatingMeter
                  label="Spin Assistance"
                  value={overview.spinRating}
                  barClass="bg-gradient-to-r from-neon-amber to-orange-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-stadium-border/75 bg-stadium-deep/60 p-3.5">
                <p className="font-mono text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Avg 1st Innings
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-white tabular-nums-strict">
                  {overview.avgFirstInningsScore}
                </p>
              </div>
              <div className="rounded-xl border border-stadium-border/75 bg-stadium-deep/60 p-3.5">
                <p className="font-mono text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Chasing Win %
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-neon-emerald-bright tabular-nums-strict">
                  {overview.chasingWinPct}%
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 text-xs">
              <div className="flex items-start gap-2.5 rounded-xl border border-stadium-border/70 bg-stadium-deep/50 p-3">
                <CloudSun
                  className="mt-0.5 h-4 w-4 shrink-0 text-neon-sky-bright"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-bold text-slate-100">Weather &amp; Dew</p>
                  <p className="mt-0.5 text-slate-300">{overview.weather}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-stadium-border/70 bg-stadium-deep/50 p-3">
                <Coins
                  className="mt-0.5 h-4 w-4 shrink-0 text-neon-gold"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-bold text-slate-100">Toss Insight</p>
                  <p className="mt-0.5 text-slate-300">
                    {overview.tossInsight}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Players to Watch + Probable XIs */}
          <div className="flex flex-col gap-4">
            <div className="glass-card flex flex-col gap-3 rounded-2xl p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <UserRound
                  className="h-4 w-4 text-neon-gold"
                  aria-hidden="true"
                />
                <h3 className="font-display text-sm font-bold text-white">
                  Key Players to Watch
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {overview.playersToWatch.map((player) => (
                  <div
                    key={player.name}
                    className="flex flex-col gap-1.5 rounded-xl border border-stadium-border/75 bg-stadium-deep/55 p-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br font-display text-[10px] font-bold text-white ${teamGradient(player.teamShort)}`}
                      >
                        {getInitials(player.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-display text-xs font-bold text-white">
                          {player.name}
                        </p>
                        <p className="font-mono text-[10px] text-slate-400">
                          {player.teamShort} · {player.role}
                        </p>
                      </div>
                    </div>
                    <p className="text-[11px] leading-snug text-emerald-200/85">
                      {player.formNote}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-card flex flex-col gap-3 rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users
                    className="h-4 w-4 text-neon-emerald-bright"
                    aria-hidden="true"
                  />
                  <h3 className="font-display text-sm font-bold text-white">
                    Probable Playing XIs
                  </h3>
                </div>

                <div
                  role="tablist"
                  aria-label="Choose team probable XI"
                  className="inline-flex rounded-xl border border-stadium-border bg-stadium-deep/75 p-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={xiTab === 'A'}
                    onClick={() => setXiTab('A')}
                    className={`min-h-[34px] rounded-lg px-3 text-[11px] font-bold transition-colors ${
                      xiTab === 'A'
                        ? 'bg-neon-sky/25 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {teamA.shortName} XI
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={xiTab === 'B'}
                    onClick={() => setXiTab('B')}
                    className={`min-h-[34px] rounded-lg px-3 text-[11px] font-bold transition-colors ${
                      xiTab === 'B'
                        ? 'bg-neon-emerald/25 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {teamB.shortName} XI
                  </button>
                </div>
              </div>

              <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {(xiTab === 'A'
                  ? overview.teamAProbableXI
                  : overview.teamBProbableXI
                ).map(renderPlayerLine)}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Head-to-Head Record */}
      <section
        id="preview-h2h"
        aria-labelledby="heading-h2h"
        className="scroll-mt-24 flex flex-col gap-4"
      >
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-neon-amber/15 text-neon-gold">
            <Trophy className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="heading-h2h"
              className="font-display text-lg font-extrabold text-white"
            >
              Head-to-Head Record
            </h2>
            <p className="text-[11px] text-slate-400">
              Rivalry snapshot, peak totals, and the last 5 meetings
            </p>
          </div>
        </div>

        <div className="glass-card flex flex-col gap-5 rounded-2xl p-4 sm:p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-stadium-border/75 bg-stadium-deep/60 p-3.5 text-center">
              <p className="font-mono text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                Played
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold text-white tabular-nums-strict">
                {headToHead.totalPlayed}
              </p>
            </div>
            <div className="rounded-xl border border-neon-sky/40 bg-neon-sky/10 p-3.5 text-center">
              <p className="font-mono text-[10px] font-bold tracking-wider text-neon-sky-bright uppercase">
                {teamA.shortName} Wins
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold text-neon-sky-bright tabular-nums-strict">
                {headToHead.teamAWins}
              </p>
            </div>
            <div className="rounded-xl border border-neon-emerald/40 bg-neon-emerald/10 p-3.5 text-center">
              <p className="font-mono text-[10px] font-bold tracking-wider text-neon-emerald-bright uppercase">
                {teamB.shortName} Wins
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold text-neon-emerald-bright tabular-nums-strict">
                {headToHead.teamBWins}
              </p>
            </div>
            <div className="rounded-xl border border-slate-500/40 bg-slate-600/15 p-3.5 text-center">
              <p className="font-mono text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                Draw / NR
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold text-slate-200 tabular-nums-strict">
                {headToHead.drawsOrNR}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between font-mono text-[11px] font-bold tabular-nums-strict">
              <span className="text-neon-sky-bright">
                {teamA.shortName} {h2hTeamAPct}%
              </span>
              {headToHead.drawsOrNR > 0 && (
                <span className="text-slate-300">
                  Draw / NR {h2hDrawPct}%
                </span>
              )}
              <span className="text-neon-emerald-bright">
                {teamB.shortName} {h2hTeamBPct}%
              </span>
            </div>
            <ProbabilitySplitBar
              teamAShort={teamA.shortName}
              teamBShort={teamB.shortName}
              teamAPct={h2hTeamAPct}
              teamBPct={h2hTeamBPct}
              drawPct={headToHead.drawsOrNR > 0 ? h2hDrawPct : undefined}
              heightClass="h-3"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-xl border border-stadium-border/75 bg-stadium-deep/55 px-4 py-3">
              <div>
                <p className="font-mono text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Highest Total · {teamA.shortName}
                </p>
                <p className="text-xs font-semibold text-slate-200">
                  {teamA.name}
                </p>
              </div>
              <span className="font-display text-xl font-extrabold text-neon-sky-bright tabular-nums-strict">
                {headToHead.highestTeamA}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-stadium-border/75 bg-stadium-deep/55 px-4 py-3">
              <div>
                <p className="font-mono text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Highest Total · {teamB.shortName}
                </p>
                <p className="text-xs font-semibold text-slate-200">
                  {teamB.name}
                </p>
              </div>
              <span className="font-display text-xl font-extrabold text-neon-emerald-bright tabular-nums-strict">
                {headToHead.highestTeamB}
              </span>
            </div>
          </div>

          <div>
            <h3 className="mb-2.5 flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-wider text-slate-300 uppercase">
              <Shield className="h-3.5 w-3.5 text-neon-gold" aria-hidden="true" />
              <span>Last 5 Meetings</span>
            </h3>

            <div className="flex flex-col gap-2">
              {headToHead.lastFive.map((meeting, idx) => {
                const isTeamA =
                  meeting.winnerShort.toUpperCase() ===
                  teamA.shortName.toUpperCase();
                const isTeamB =
                  meeting.winnerShort.toUpperCase() ===
                  teamB.shortName.toUpperCase();
                const badgeClass = isTeamA
                  ? 'border-neon-sky/45 bg-neon-sky/15 text-neon-sky-bright'
                  : isTeamB
                    ? 'border-neon-emerald/45 bg-neon-emerald/15 text-neon-emerald-bright'
                    : 'border-slate-500/45 bg-slate-600/25 text-slate-200';

                return (
                  <div
                    key={`${meeting.date}-${idx}`}
                    className="flex flex-col gap-2 rounded-xl border border-stadium-border/75 bg-stadium-deep/55 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                        <span className="font-mono font-semibold text-slate-200">
                          {meeting.date}
                        </span>
                        <span>·</span>
                        <span className="truncate">{meeting.venue}</span>
                      </div>
                      <p className="mt-1 font-mono text-xs font-semibold text-white">
                        {meeting.scores}
                      </p>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center self-start rounded-full border px-3 py-1 text-[11px] font-bold sm:self-center ${badgeClass}`}
                    >
                      {meeting.margin}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Critics Win Probability */}
      <section
        id="preview-critics"
        aria-labelledby="heading-critics"
        className="scroll-mt-24 flex flex-col gap-4"
      >
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-neon-emerald/15 text-neon-emerald-bright">
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="heading-critics"
              className="font-display text-lg font-extrabold text-white"
            >
              Match Winning Probability
            </h2>
            <p className="text-[11px] text-slate-400">
              Aggregated consensus based on current critics &amp; analysts
            </p>
          </div>
        </div>

        <div className="glass-card flex flex-col gap-5 rounded-2xl p-4 sm:p-5">
          {/* Consensus Meter */}
          <div className="rounded-2xl border border-neon-emerald/30 bg-gradient-to-br from-neon-sky/8 via-stadium-deep/80 to-neon-emerald/8 p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wider text-neon-emerald-bright uppercase">
                <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Critics Consensus Meter</span>
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {criticsWinProbability.critics.length} analysts polled
              </span>
            </div>

            <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2 font-mono tabular-nums-strict">
              <span className="text-base font-extrabold text-neon-sky-bright sm:text-lg">
                {teamA.name} · {criticsWinProbability.teamAPct}%
              </span>
              {hasDrawPct && (
                <span className="text-sm font-bold text-slate-300">
                  Draw · {criticsWinProbability.drawPct}%
                </span>
              )}
              <span className="text-base font-extrabold text-neon-emerald-bright sm:text-lg">
                {teamB.name} · {criticsWinProbability.teamBPct}%
              </span>
            </div>

            <ProbabilitySplitBar
              teamAShort={teamA.shortName}
              teamBShort={teamB.shortName}
              teamAPct={criticsWinProbability.teamAPct}
              teamBPct={criticsWinProbability.teamBPct}
              drawPct={criticsWinProbability.drawPct}
              heightClass="h-4"
            />

            <p className="mt-3 text-xs leading-relaxed text-slate-200">
              {criticsWinProbability.consensusNote}
            </p>
          </div>

          {/* Individual Critic Cards */}
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {criticsWinProbability.critics.map((critic) => {
              const favoredIsA =
                critic.favoredTeamShort.toUpperCase() ===
                teamA.shortName.toUpperCase();
              const favoredIsB =
                critic.favoredTeamShort.toUpperCase() ===
                teamB.shortName.toUpperCase();
              const pillClass = favoredIsA
                ? 'border-neon-sky/45 bg-neon-sky/15 text-neon-sky-bright'
                : favoredIsB
                  ? 'border-neon-emerald/45 bg-neon-emerald/15 text-neon-emerald-bright'
                  : 'border-slate-500/45 bg-slate-600/25 text-slate-200';
              const criticHasDraw =
                typeof critic.drawPct === 'number' && critic.drawPct > 0;

              return (
                <article
                  key={critic.name}
                  className="flex flex-col gap-3 rounded-2xl border border-stadium-border/80 bg-stadium-deep/60 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-stadium-border bg-stadium-card font-display text-xs font-bold text-white">
                        {getInitials(critic.name)}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-sm font-bold text-white">
                          {critic.name}
                        </h3>
                        <p className="truncate text-[11px] text-slate-400">
                          {critic.role}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold ${pillClass}`}
                    >
                      Picks {critic.favoredTeamShort}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between font-mono text-[11px] font-semibold tabular-nums-strict">
                      <span className="text-neon-sky-bright">
                        {teamA.shortName} {critic.teamAPct}%
                      </span>
                      {criticHasDraw && (
                        <span className="text-slate-300">
                          Draw {critic.drawPct}%
                        </span>
                      )}
                      <span className="text-neon-emerald-bright">
                        {teamB.shortName} {critic.teamBPct}%
                      </span>
                    </div>
                    <ProbabilitySplitBar
                      teamAShort={teamA.shortName}
                      teamBShort={teamB.shortName}
                      teamAPct={critic.teamAPct}
                      teamBPct={critic.teamBPct}
                      drawPct={critic.drawPct}
                      heightClass="h-2.5"
                    />
                  </div>

                  <blockquote className="border-l-2 border-neon-emerald/45 pl-3 text-xs leading-relaxed text-slate-300 italic">
                    &ldquo;{critic.verdict}&rdquo;
                  </blockquote>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 4: Current Discussion */}
      <section
        id="preview-discussion"
        aria-labelledby="heading-discussion"
        className="scroll-mt-24 flex flex-col gap-4"
      >
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-neon-violet/18 text-neon-violet-bright">
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="heading-discussion"
              className="font-display text-lg font-extrabold text-white"
            >
              Current Discussion
            </h2>
            <p className="text-[11px] text-slate-400">
              Trending pre-match talking points and fan debate
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)]">
          {/* Trending Talking Points */}
          <div className="glass-card flex flex-col gap-3 rounded-2xl p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Flame
                className="h-4 w-4 text-neon-gold"
                aria-hidden="true"
              />
              <h3 className="font-display text-sm font-bold text-white">
                Trending Talking Points
              </h3>
            </div>

            <div className="flex flex-col gap-2.5">
              {discussion.hotTopics.map((topic) => {
                const upvoted = upvotedTopics.has(topic.id);
                const votes = topic.initialVotes + (upvoted ? 1 : 0);
                return (
                  <article
                    key={topic.id}
                    className="flex flex-col gap-2 rounded-xl border border-stadium-border/75 bg-stadium-deep/55 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <span className="inline-flex rounded-full border border-neon-violet/40 bg-neon-violet/14 px-2 py-0.5 font-mono text-[9px] font-bold text-neon-violet-bright uppercase">
                          {topic.tag}
                        </span>
                        <h4 className="mt-1.5 font-display text-xs font-bold leading-snug text-white sm:text-sm">
                          {topic.title}
                        </h4>
                      </div>

                      <button
                        type="button"
                        aria-pressed={upvoted}
                        onClick={() => toggleTopicVote(topic.id)}
                        className={`inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border px-2.5 font-mono text-xs font-bold tabular-nums-strict transition-colors ${
                          upvoted
                            ? 'border-neon-emerald-bright/60 bg-neon-emerald/20 text-neon-emerald-bright'
                            : 'border-stadium-border bg-stadium-card text-slate-300 hover:border-neon-emerald/50 hover:text-white'
                        }`}
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{votes}</span>
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-300">
                      {topic.summary}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>

          {/* Interactive Fan Discussion Thread */}
          <div className="glass-card flex flex-col gap-4 rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-white">
                Fan Discussion Thread
              </h3>
              <span className="rounded-full border border-stadium-border bg-stadium-deep px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300 tabular-nums-strict">
                {allComments.length} comments
              </span>
            </div>

            <form onSubmit={handlePostComment} className="flex flex-col gap-2">
              <label htmlFor={composerId} className="sr-only">
                Share your take on this match
              </label>
              <textarea
                id={composerId}
                rows={3}
                maxLength={MAX_COMMENT_LENGTH}
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (postError) setPostError(null);
                  if (postNotice) setPostNotice(null);
                }}
                placeholder="Share your take on this match..."
                className="w-full resize-none rounded-xl border border-stadium-border bg-stadium-deep/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 transition-colors focus:border-neon-emerald-bright/60 focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">
                  Posting as{' '}
                  <strong className="font-semibold text-slate-200">
                    {user?.name || 'Cricket Fan'}
                  </strong>{' '}
                  ·{' '}
                  <span
                    className={`font-mono tabular-nums-strict ${
                      remainingChars < 40
                        ? 'text-neon-gold'
                        : 'text-slate-400'
                    }`}
                  >
                    {remainingChars} left
                  </span>
                </span>

                <button
                  type="submit"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-neon-sky to-neon-emerald px-4 text-xs font-bold text-stadium-deep shadow-sm transition-transform hover:-translate-y-0.5"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Post</span>
                </button>
              </div>

              {postError && (
                <p
                  role="alert"
                  className="text-xs font-medium text-neon-crimson"
                >
                  {postError}
                </p>
              )}
              {postNotice && (
                <p
                  role="status"
                  aria-live="polite"
                  className="text-xs font-medium text-neon-emerald-bright"
                >
                  {postNotice}
                </p>
              )}
            </form>

            <div
              role="log"
              aria-live="polite"
              aria-label="Pre-match fan comments"
              className="flex flex-col gap-2.5"
            >
              {allComments.map((comment) => {
                const liked = likedComments.has(comment.id);
                const likeCount = comment.likes + (liked ? 1 : 0);
                return (
                  <article
                    key={comment.id}
                    className="flex flex-col gap-2 rounded-xl border border-stadium-border/75 bg-stadium-deep/55 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stadium-border bg-stadium-card font-display text-[11px] font-bold text-white">
                          {getInitials(comment.author)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate font-display text-xs font-bold text-white">
                              {comment.author}
                            </span>
                            {comment.badge && (
                              <span className="rounded border border-neon-sky/35 bg-neon-sky/12 px-1.5 py-0.5 font-mono text-[9px] font-bold text-neon-sky-bright">
                                {comment.badge}
                              </span>
                            )}
                          </div>
                          <p className="truncate font-mono text-[10px] text-slate-400">
                            {comment.handle} · {comment.timeAgo}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        aria-pressed={liked}
                        aria-label={`Like comment by ${comment.author}`}
                        onClick={() => toggleCommentLike(comment.id)}
                        className={`inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border px-2 font-mono text-[11px] font-semibold tabular-nums-strict transition-colors ${
                          liked
                            ? 'border-pink-400/55 bg-pink-500/18 text-pink-200'
                            : 'border-stadium-border bg-stadium-card text-slate-300 hover:border-pink-400/40 hover:text-white'
                        }`}
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                        <span>{likeCount}</span>
                      </button>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-200">
                      {comment.text}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
