import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  RefreshCw,
  Scale,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  ApiError,
  askLeaguesAi,
  fetchLeaguesDirectory,
  type LeagueRuleItem,
} from '../../lib/api';
import type { BallType } from '../../types/cricket';
import { CricketBallBadge } from '../ui/CricketBallBadge';

interface LeaguesPageProps {
  initialLeagueId?: string;
}

type CategoryFilterId =
  | 'all'
  | 'international'
  | 'mens-senior'
  | 'mens-youth'
  | 'mens-other'
  | 'womens-senior'
  | 'womens-youth'
  | 'franchise-local';

interface FilterPill {
  id: CategoryFilterId;
  label: string;
  categories: readonly string[];
}

const FILTER_PILLS: readonly FilterPill[] = [
  { id: 'all', label: 'All', categories: [] },
  { id: 'international', label: 'International', categories: ['international'] },
  { id: 'mens-senior', label: "Men's Senior", categories: ['mens-senior'] },
  {
    id: 'mens-youth',
    label: "Men's U23 / U19 / U16",
    categories: ['mens-u23', 'mens-u19', 'mens-u16'],
  },
  { id: 'mens-other', label: "Other Men's", categories: ['mens-other'] },
  { id: 'womens-senior', label: "Women's Senior", categories: ['womens-senior'] },
  {
    id: 'womens-youth',
    label: "Women's U23 / U19 / U15",
    categories: ['womens-u23', 'womens-u19', 'womens-u15'],
  },
  {
    id: 'franchise-local',
    label: 'Franchise & Local',
    categories: ['franchise', 'state-local'],
  },
];

const BALL_META: Record<BallType, { label: string; badgeClass: string }> = {
  red: {
    label: 'Red Ball',
    badgeClass: 'border-red-400/40 bg-red-500/15 text-red-200',
  },
  white: {
    label: 'White Ball',
    badgeClass: 'border-slate-300/35 bg-white/10 text-slate-100',
  },
  pink: {
    label: 'Pink Ball',
    badgeClass: 'border-pink-400/45 bg-pink-500/15 text-pink-200',
  },
};

const GENDER_LABEL: Record<LeagueRuleItem['gender'], string> = {
  men: "Men's",
  women: "Women's",
  both: "Men's & Women's",
};

const GLOBAL_STARTER_PROMPTS: readonly string[] = [
  'Who won IPL 2026 and who was the runner-up?',
  'Impact Player rule in IPL?',
  'No-toss rule in C.K. Nayudu Trophy?',
  'History of Ranji Trophy in 2 lines',
];

const MAX_QUESTION_LEN = 300;

interface ChatEntry {
  id: string;
  question: string;
  answer?: string;
  source?: 'groq' | 'local';
  matchedLeagueName?: string | null;
  error?: string;
  pending?: boolean;
}

function formatSeasonBadge(seasonNumber: number | string): string {
  return typeof seasonNumber === 'number'
    ? `Season ${seasonNumber}`
    : seasonNumber;
}

export function LeaguesPage({ initialLeagueId }: LeaguesPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<CategoryFilterId>('all');
  const [selectedLeagueId, setSelectedLeagueId] = useState<string | null>(
    () => initialLeagueId ?? null
  );
  const [scopeAllLeagues, setScopeAllLeagues] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'list' | 'chat'>('list');
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<ChatEntry[]>([]);

  const detailRef = useRef<HTMLElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const entryCounterRef = useRef(0);

  const leaguesQuery = useQuery({
    queryKey: ['leagues-directory'],
    queryFn: () => fetchLeaguesDirectory(),
    staleTime: 5 * 60_000,
  });

  const categories = useMemo(
    () => leaguesQuery.data?.categories ?? [],
    [leaguesQuery.data?.categories]
  );
  const leagues = useMemo(
    () => leaguesQuery.data?.leagues ?? [],
    [leaguesQuery.data?.leagues]
  );

  const categoryLabelMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.label])),
    [categories]
  );

  const selectedLeague = useMemo(
    () =>
      selectedLeagueId
        ? leagues.find((lg) => lg.id === selectedLeagueId) ?? null
        : null,
    [leagues, selectedLeagueId]
  );

  const activeCategorySet = useMemo(() => {
    const pill = FILTER_PILLS.find((p) => p.id === activeFilter);
    return pill && pill.categories.length > 0 ? new Set(pill.categories) : null;
  }, [activeFilter]);

  const filteredLeagues = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return leagues.filter((lg) => {
      if (activeCategorySet && !activeCategorySet.has(lg.category)) {
        return false;
      }
      if (!needle) return true;
      const catLabel = (categoryLabelMap.get(lg.category) ?? '').toLowerCase();
      const seasonText = (lg.previousSeasons ?? []).flatMap((s) => [
        String(s.seasonNumber),
        s.year,
        s.winner,
        s.runnerUp,
      ]);
      const blob = [
        lg.name,
        lg.shortName,
        lg.category,
        catLabel,
        lg.governingBody,
        lg.format,
        lg.ballType,
        lg.drsRule,
        lg.briefHistory,
        lg.notableFact,
        ...lg.keyRules,
        ...seasonText,
      ]
        .join(' ')
        .toLowerCase();
      return blob.includes(needle);
    });
  }, [leagues, activeCategorySet, searchQuery, categoryLabelMap]);

  const groupedLeagues = useMemo(() => {
    const buckets = new Map<string, LeagueRuleItem[]>();
    for (const lg of filteredLeagues) {
      const existing = buckets.get(lg.category);
      if (existing) {
        existing.push(lg);
      } else {
        buckets.set(lg.category, [lg]);
      }
    }
    return categories
      .filter((cat) => buckets.has(cat.id))
      .map((cat) => ({
        category: cat,
        items: buckets.get(cat.id) ?? [],
      }));
  }, [categories, filteredLeagues]);

  const scrollChatToBottom = () => {
    window.requestAnimationFrame(() => {
      const el = chatScrollRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    });
  };

  const askMutation = useMutation({
    mutationFn: ({
      question,
      leagueId,
    }: {
      entryId: string;
      question: string;
      leagueId?: string;
    }) => askLeaguesAi(question, leagueId),
    onSuccess: (data, variables) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === variables.entryId
            ? {
                ...msg,
                pending: false,
                answer: data.answer,
                source: data.source,
                matchedLeagueName: data.matchedLeagueName,
              }
            : msg
        )
      );
      scrollChatToBottom();
    },
    onError: (err, variables) => {
      const errorText =
        err instanceof ApiError
          ? err.retryAfterSec
            ? `Rate limited — please wait ${err.retryAfterSec}s before asking again.`
            : err.error
          : 'Could not reach the Ask Leagues AI assistant right now. Please try again.';
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === variables.entryId
            ? {
                ...msg,
                pending: false,
                error: errorText,
              }
            : msg
        )
      );
      scrollChatToBottom();
    },
  });

  const submitQuestion = (
    rawQuestion: string,
    explicitLeagueId?: string | null
  ) => {
    const cleaned = rawQuestion.trim();
    if (cleaned.length < 2 || cleaned.length > MAX_QUESTION_LEN) return;
    if (askMutation.isPending) return;

    const leagueIdToSend =
      explicitLeagueId === null
        ? undefined
        : explicitLeagueId !== undefined
          ? explicitLeagueId
          : !scopeAllLeagues && selectedLeague
            ? selectedLeague.id
            : undefined;

    entryCounterRef.current += 1;
    const entryId = `league-q-${entryCounterRef.current}`;
    setMessages((prev) => [
      ...prev,
      { id: entryId, question: cleaned, pending: true },
    ]);
    setDraft('');
    setMobilePanel('chat');
    scrollChatToBottom();

    askMutation.mutate({
      entryId,
      question: cleaned,
      leagueId: leagueIdToSend,
    });
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitQuestion(draft);
  };

  const handleSelectLeague = (leagueId: string) => {
    setSelectedLeagueId(leagueId);
    setScopeAllLeagues(false);
    setMobilePanel('list');
    window.requestAnimationFrame(() => {
      detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const starterPrompts = useMemo<readonly string[]>(() => {
    if (selectedLeague && !scopeAllLeagues) {
      return [
        `Recent winners & runners-up of ${selectedLeague.shortName}?`,
        `Explain key rules of ${selectedLeague.shortName} briefly`,
        `What is the DRS rule in ${selectedLeague.shortName}?`,
        `History of ${selectedLeague.shortName} in 2 lines`,
      ];
    }
    return GLOBAL_STARTER_PROMPTS;
  }, [selectedLeague, scopeAllLeagues]);

  const effectiveScopeLabel =
    selectedLeague && !scopeAllLeagues
      ? `Selected: ${selectedLeague.shortName}`
      : 'All Leagues';

  return (
    <section
      aria-label="Cricket leagues directory, rules and AI assistant"
      className="flex w-full flex-col gap-5 pb-8"
    >
      {/* Header + Search + Category Filters */}
      <div className="glass-card flex flex-col gap-4 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-neon-sky/25 to-neon-emerald/20 text-neon-emerald-bright ring-1 ring-neon-emerald/35">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-mono text-[10px] font-bold tracking-wider text-neon-sky-bright uppercase">
                Complete Leagues Archive
              </p>
              <h1 className="font-display text-lg font-extrabold text-white sm:text-xl">
                Leagues Directory &amp; Rules
              </h1>
              <p className="text-xs text-slate-400">
                History, playing rules, DRS quotas &amp; past champions from ICC
                to state T20 leagues
              </p>
            </div>
          </div>

          <span className="rounded-full border border-stadium-border bg-stadium-deep/75 px-3 py-1 font-mono text-[11px] font-semibold text-slate-300 tabular-nums-strict">
            Showing {filteredLeagues.length} of {leagues.length} leagues
          </span>
        </div>

        {/* Search Input */}
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-3.5 h-4 w-4 text-neon-emerald-bright"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search any league, trophy, winner, or format..."
            aria-label="Search cricket leagues, trophies, winners, or formats"
            className="h-11 w-full rounded-xl border border-stadium-border bg-stadium-deep/80 pr-10 pl-10 text-sm text-white placeholder-slate-400 transition-colors focus:border-neon-emerald-bright/60 focus:outline-none"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear league search"
              className="absolute right-2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-stadium-elevated hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Category Filter Pills */}
        <div
          role="group"
          aria-label="Filter leagues by category"
          className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
        >
          {FILTER_PILLS.map((pill) => {
            const active = activeFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveFilter(pill.id)}
                className={`inline-flex min-h-[36px] shrink-0 items-center rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-neon-emerald-bright/65 bg-neon-emerald/18 text-white'
                    : 'border-stadium-border bg-stadium-deep/65 text-slate-300 hover:border-slate-500/70 hover:text-white'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {/* Mobile Panel Toggle (Browse vs Ask Leagues AI) */}
        <div
          role="tablist"
          aria-label="Leagues workspace view"
          className="grid grid-cols-2 gap-1.5 rounded-xl border border-stadium-border bg-stadium-deep/75 p-1 lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobilePanel === 'list'}
            onClick={() => setMobilePanel('list')}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
              mobilePanel === 'list'
                ? 'bg-neon-emerald/22 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Leagues ({filteredLeagues.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePanel === 'chat'}
            onClick={() => setMobilePanel('chat')}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
              mobilePanel === 'chat'
                ? 'bg-neon-violet/25 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ask Leagues AI</span>
          </button>
        </div>
      </div>

      {/* Two-Column Desktop Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Selected League Detail Card + Grouped Directory */}
        <div
          className={`flex min-w-0 flex-col gap-4 lg:col-span-7 xl:col-span-8 ${
            mobilePanel === 'chat' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {selectedLeague && (
            <article
              ref={detailRef}
              aria-label={`${selectedLeague.name} details`}
              className="glass-card relative scroll-mt-24 rounded-2xl border border-neon-emerald-bright/45 p-4 shadow-[0_0_28px_rgba(16,185,129,0.12)] sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-neon-emerald/45 bg-neon-emerald/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-neon-emerald-bright uppercase">
                    {categoryLabelMap.get(selectedLeague.category) ??
                      selectedLeague.category}
                  </span>
                  <span className="rounded-full border border-neon-sky/35 bg-neon-sky/12 px-2.5 py-0.5 text-[10px] font-semibold text-neon-sky-bright">
                    {GENDER_LABEL[selectedLeague.gender]}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${BALL_META[selectedLeague.ballType].badgeClass}`}
                  >
                    {BALL_META[selectedLeague.ballType].label}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <CricketBallBadge
                    size="sm"
                    variant={selectedLeague.ballType}
                    spinning={false}
                    title={BALL_META[selectedLeague.ballType].label}
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedLeagueId(null)}
                    aria-label="Close selected league panel"
                    className="inline-flex h-9 w-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border border-stadium-border bg-stadium-deep/80 text-slate-300 transition-colors hover:border-neon-crimson/55 hover:bg-neon-crimson/15 hover:text-white"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <h2 className="mt-3 font-display text-lg font-extrabold text-white sm:text-xl">
                {selectedLeague.name}
              </h2>

              <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-stadium-border bg-stadium-deep/65 px-2.5 py-1 font-medium text-slate-200">
                  <Scale
                    className="h-3.5 w-3.5 text-neon-sky-bright"
                    aria-hidden="true"
                  />
                  <span>{selectedLeague.governingBody}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-stadium-border bg-stadium-deep/65 px-2.5 py-1 font-mono font-medium text-slate-200">
                  <Calendar
                    className="h-3.5 w-3.5 text-neon-gold"
                    aria-hidden="true"
                  />
                  <span>Founded {selectedLeague.founded}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-stadium-border bg-stadium-deep/65 px-2.5 py-1 font-medium text-slate-200">
                  {selectedLeague.format}
                </span>
              </div>

              <div className="mt-3 flex items-start gap-2 rounded-xl border border-neon-sky/30 bg-neon-sky/10 px-3.5 py-2.5 text-xs text-sky-100">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-neon-sky-bright"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-bold text-white">DRS:</strong>{' '}
                  {selectedLeague.drsRule}
                </span>
              </div>

              <div className="mt-4">
                <h3 className="font-mono text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Brief History
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-200">
                  {selectedLeague.briefHistory}
                </p>
              </div>

              <div className="mt-4">
                <h3 className="font-mono text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Key Rules
                </h3>
                <ul className="mt-2 flex flex-col gap-1.5">
                  {selectedLeague.keyRules.map((rule) => (
                    <li
                      key={rule}
                      className="flex items-start gap-2 text-xs leading-relaxed text-slate-200 sm:text-sm"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-neon-emerald-bright"
                        aria-hidden="true"
                      />
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="mt-3.5 rounded-xl border border-neon-amber/30 bg-neon-amber/10 px-3.5 py-2 text-xs text-amber-100">
                <strong className="font-bold text-neon-gold">Notable:</strong>{' '}
                {selectedLeague.notableFact}
              </p>

              {/* Previous Seasons Winners & Runners-Up Table */}
              {Array.isArray(selectedLeague.previousSeasons) &&
                selectedLeague.previousSeasons.length > 0 && (
                  <div className="mt-4 border-t border-stadium-border/75 pt-4">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <h3 className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-wider text-neon-gold uppercase">
                        <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Previous Seasons</span>
                      </h3>
                      <span className="rounded-full border border-neon-amber/35 bg-neon-amber/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-neon-gold tabular-nums-strict">
                        {selectedLeague.previousSeasons.length}{' '}
                        {selectedLeague.previousSeasons.length === 1
                          ? 'season'
                          : 'seasons'}
                      </span>
                    </div>

                    <div className="max-h-72 overflow-x-auto overflow-y-auto rounded-xl border border-stadium-border/80 bg-stadium-deep/65">
                      <table className="w-full min-w-[440px] border-collapse text-left text-xs">
                        <thead className="sticky top-0 z-10 border-b border-stadium-border bg-stadium-card/95 backdrop-blur-sm">
                          <tr className="font-mono text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                            <th scope="col" className="px-3.5 py-2.5">
                              Season
                            </th>
                            <th scope="col" className="px-3.5 py-2.5">
                              Year
                            </th>
                            <th scope="col" className="px-3.5 py-2.5">
                              Winner
                            </th>
                            <th scope="col" className="px-3.5 py-2.5">
                              Runner-up
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stadium-border/55">
                          {selectedLeague.previousSeasons.map((season, idx) => (
                            <tr
                              key={`${selectedLeague.id}-${season.seasonNumber}-${season.year}`}
                              className={
                                idx === 0
                                  ? 'bg-neon-emerald/8 transition-colors hover:bg-neon-emerald/14'
                                  : 'transition-colors hover:bg-stadium-elevated/45'
                              }
                            >
                              <td className="px-3.5 py-2.5 whitespace-nowrap">
                                <span className="inline-flex rounded-md border border-stadium-border bg-stadium-card px-2 py-0.5 font-mono text-[10px] font-bold text-slate-200 tabular-nums-strict">
                                  {formatSeasonBadge(season.seasonNumber)}
                                </span>
                              </td>
                              <td className="px-3.5 py-2.5 font-mono text-[11px] font-medium whitespace-nowrap text-slate-300 tabular-nums-strict">
                                {season.year}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <span className="inline-flex items-center gap-1.5 font-semibold text-neon-emerald-bright">
                                  <Trophy
                                    className="h-3 w-3 shrink-0 text-neon-gold"
                                    aria-hidden="true"
                                  />
                                  <span>{season.winner}</span>
                                </span>
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-300">
                                {season.runnerUp}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

              {/* Quick Ask AI Shortcut Buttons */}
              <div className="mt-4 border-t border-stadium-border/75 pt-3.5">
                <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wider text-neon-violet-bright uppercase">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ask Leagues AI about {selectedLeague.shortName}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    {
                      label: 'Recent winners & runners-up?',
                      prompt: `Who are the recent winners and runners-up of ${selectedLeague.name}?`,
                    },
                    {
                      label: 'Explain key rules briefly',
                      prompt: `Explain key rules of ${selectedLeague.name} briefly`,
                    },
                    {
                      label: 'What is the DRS rule?',
                      prompt: `What is the DRS rule in ${selectedLeague.name}?`,
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      disabled={askMutation.isPending}
                      onClick={() =>
                        submitQuestion(item.prompt, selectedLeague.id)
                      }
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-neon-violet/45 bg-neon-violet/14 px-3 py-1.5 text-left text-xs font-semibold text-violet-100 transition-colors hover:border-neon-violet-bright/70 hover:bg-neon-violet/24 disabled:opacity-60"
                    >
                      <span>{item.label}</span>
                      <ArrowRight
                        className="h-3 w-3 shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </article>
          )}

          {/* Grouped Directory List */}
          {leaguesQuery.isPending && !leaguesQuery.data ? (
            <div className="flex flex-col gap-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="glass-card h-20 animate-shimmer rounded-2xl"
                />
              ))}
            </div>
          ) : leaguesQuery.isError && !leaguesQuery.data ? (
            <div
              role="alert"
              className="glass-card flex flex-col items-center justify-center rounded-2xl border border-neon-crimson/40 bg-neon-crimson/10 px-6 py-12 text-center"
            >
              <AlertCircle
                className="mb-2.5 h-7 w-7 text-neon-crimson"
                aria-hidden="true"
              />
              <h2 className="font-display text-base font-bold text-white">
                Could not load leagues directory
              </h2>
              <p className="mt-1 max-w-sm text-xs text-rose-100/85">
                {leaguesQuery.error instanceof Error
                  ? leaguesQuery.error.message
                  : 'Please check your connection and try again.'}
              </p>
              <button
                type="button"
                onClick={() => void leaguesQuery.refetch()}
                className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-neon-crimson/25 px-4 text-xs font-semibold text-white transition-colors hover:bg-neon-crimson/35"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : groupedLeagues.length === 0 ? (
            <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
              <Search
                className="mb-2.5 h-6 w-6 text-slate-500"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-slate-200">
                No leagues match &ldquo;{searchQuery.trim()}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveFilter('all');
                }}
                className="mt-3 rounded-xl border border-neon-sky/40 bg-neon-sky/15 px-3.5 py-2 text-xs font-semibold text-neon-sky-bright hover:bg-neon-sky/25"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {groupedLeagues.map(({ category, items }) => (
                <div key={category.id} className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <h2 className="font-mono text-[11px] font-bold tracking-wider text-neon-sky-bright uppercase">
                      {category.label}
                    </h2>
                    <span className="font-mono text-[10px] text-slate-500">
                      {items.length}
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    {items.map((league) => {
                      const isSelected = league.id === selectedLeagueId;
                      const latestSeason = league.previousSeasons?.[0];
                      return (
                        <button
                          key={league.id}
                          type="button"
                          onClick={() => handleSelectLeague(league.id)}
                          aria-pressed={isSelected}
                          className={`glass-card group flex w-full items-center justify-between gap-3 rounded-2xl p-3.5 text-left transition-all sm:px-4 ${
                            isSelected
                              ? 'border-neon-emerald-bright/65 bg-neon-emerald/12 shadow-[0_0_20px_rgba(16,185,129,0.16)]'
                              : 'hover:-translate-y-0.5 hover:border-neon-sky/45 hover:bg-stadium-elevated/70'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <CricketBallBadge
                              size="sm"
                              variant={league.ballType}
                              spinning={false}
                              title={BALL_META[league.ballType].label}
                            />
                            <div className="min-w-0">
                              <p className="truncate font-display text-sm font-bold text-white">
                                {league.name}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400">
                                <span className="truncate">
                                  {league.format} · Founded {league.founded}
                                </span>
                                {latestSeason && (
                                  <span className="inline-flex max-w-[220px] items-center gap-1 truncate rounded-full border border-neon-amber/35 bg-neon-amber/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-neon-gold">
                                    <Trophy
                                      className="h-2.5 w-2.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span className="truncate">
                                      {latestSeason.year}: {latestSeason.winner}
                                    </span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`inline-flex shrink-0 items-center gap-1 text-xs font-bold transition-transform group-hover:translate-x-0.5 ${
                              isSelected
                                ? 'text-neon-emerald-bright'
                                : 'text-neon-sky-bright'
                            }`}
                          >
                            <span className="hidden sm:inline">
                              {isSelected ? 'Viewing' : 'View League'}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Sticky Ask Leagues AI Chatbot */}
        <aside
          aria-label="Ask Leagues AI assistant"
          className={`glass-card flex h-[540px] flex-col overflow-hidden rounded-2xl border border-neon-violet/35 lg:sticky lg:top-20 lg:col-span-5 lg:h-[calc(100vh-6rem)] xl:col-span-4 ${
            mobilePanel === 'list' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Chatbot Header & Scope Toggle */}
          <div className="flex flex-col gap-2.5 border-b border-stadium-border/80 bg-stadium-deep/80 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-neon-violet/22 text-neon-violet-bright">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-sm font-bold text-white">
                    Ask Leagues AI
                  </h2>
                  <p className="text-[10px] text-slate-400">
                    Rules, DRS quotas, history &amp; past winners
                  </p>
                </div>
              </div>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  className="rounded-lg border border-stadium-border bg-stadium-card px-2 py-1 text-[10px] font-semibold text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                  selectedLeague && !scopeAllLeagues
                    ? 'border-neon-emerald/45 bg-neon-emerald/15 text-neon-emerald-bright'
                    : 'border-neon-sky/40 bg-neon-sky/12 text-neon-sky-bright'
                }`}
              >
                <span className="truncate">{effectiveScopeLabel}</span>
              </span>

              {selectedLeague && (
                <button
                  type="button"
                  onClick={() => setScopeAllLeagues((prev) => !prev)}
                  className="rounded-full border border-stadium-border bg-stadium-card px-2.5 py-1 text-[10px] font-semibold text-slate-300 transition-colors hover:border-neon-violet/55 hover:text-white"
                >
                  {scopeAllLeagues
                    ? `Scope to ${selectedLeague.shortName}`
                    : 'Switch to All Leagues'}
                </button>
              )}
            </div>
          </div>

          {/* Q&A Stream */}
          <div
            ref={chatScrollRef}
            role="log"
            aria-live="polite"
            aria-label="Leagues AI conversation"
            className="flex flex-1 flex-col gap-3 overflow-y-auto p-3.5 sm:p-4"
          >
            {messages.length === 0 ? (
              <div className="flex flex-1 flex-col justify-center gap-4">
                <div className="text-center">
                  <Sparkles
                    className="mx-auto mb-2 h-6 w-6 text-neon-violet-bright"
                    aria-hidden="true"
                  />
                  <p className="font-display text-sm font-bold text-white">
                    Skip the reading — just ask
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Ask about past winners, runners-up, rules, DRS, or history
                    for any cricket league.
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={askMutation.isPending}
                      onClick={() => submitQuestion(prompt)}
                      className="flex items-center justify-between gap-2 rounded-xl border border-stadium-border/80 bg-stadium-deep/65 px-3 py-2.5 text-left text-xs font-medium text-slate-200 transition-colors hover:border-neon-violet/55 hover:bg-neon-violet/12 hover:text-white disabled:opacity-60"
                    >
                      <span>{prompt}</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 shrink-0 text-neon-violet-bright"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className="flex flex-col gap-2">
                  <div className="max-w-[90%] self-end rounded-2xl rounded-br-sm border border-neon-sky/35 bg-neon-sky/16 px-3.5 py-2 text-xs font-medium text-white">
                    {msg.question}
                  </div>

                  {msg.pending ? (
                    <div className="self-start rounded-2xl rounded-bl-sm border border-stadium-border bg-stadium-deep/75 px-3.5 py-2.5 text-xs text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon-violet-bright"
                          aria-hidden="true"
                        />
                        <span>Checking leagues archive...</span>
                      </span>
                    </div>
                  ) : msg.error ? (
                    <div
                      role="alert"
                      className="max-w-[95%] self-start rounded-2xl rounded-bl-sm border border-neon-crimson/40 bg-neon-crimson/12 px-3.5 py-2.5 text-xs text-rose-100"
                    >
                      {msg.error}
                    </div>
                  ) : (
                    <div className="max-w-[96%] self-start rounded-2xl rounded-bl-sm border border-stadium-border bg-stadium-deep/80 p-3 text-xs leading-relaxed text-slate-100">
                      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                            msg.source === 'groq'
                              ? 'border-neon-violet/50 bg-neon-violet/20 text-neon-violet-bright'
                              : 'border-neon-emerald/45 bg-neon-emerald/15 text-neon-emerald-bright'
                          }`}
                        >
                          {msg.source === 'groq' ? 'Groq AI' : 'Instant Guide'}
                        </span>
                        {msg.matchedLeagueName && (
                          <span className="truncate rounded-full border border-stadium-border bg-stadium-card px-2 py-0.5 text-[9px] font-semibold text-slate-300">
                            {msg.matchedLeagueName}
                          </span>
                        )}
                      </div>
                      <p className="whitespace-pre-line">{msg.answer}</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleFormSubmit}
            className="flex items-center gap-2 border-t border-stadium-border/80 bg-stadium-deep/85 p-3"
          >
            <input
              type="text"
              value={draft}
              maxLength={MAX_QUESTION_LEN}
              disabled={askMutation.isPending}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about league rules, history, or winners..."
              aria-label="Ask about league rules, history, or winners"
              className="h-10 min-w-0 flex-1 rounded-xl border border-stadium-border bg-stadium-card px-3 text-xs text-white placeholder-slate-400 transition-colors focus:border-neon-violet-bright/65 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={askMutation.isPending || draft.trim().length < 2}
              aria-label="Send league question"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-neon-sky to-neon-emerald text-stadium-deep shadow-sm transition-opacity hover:opacity-90 disabled:opacity-45"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </aside>
      </div>
    </section>
  );
}
