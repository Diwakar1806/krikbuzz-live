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
    badgeClass: 'border-red-700/40 bg-red-100 text-red-950',
  },
  white: {
    label: 'White Ball',
    badgeClass: 'border-slate-900/20 bg-white/90 text-slate-900',
  },
  pink: {
    label: 'Pink Ball',
    badgeClass: 'border-pink-700/40 bg-pink-100 text-pink-950',
  },
};

const LEAGUE_ROW_CYCLE = [
  'kb-rect-aqua',
  'kb-rect-peach',
  'kb-rect-periwinkle',
  'kb-rect-rose',
  'kb-rect-lime',
  'kb-rect-orchid',
] as const;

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
      className="kb-font-jakarta flex w-full flex-col gap-5 pb-8"
    >
      {/* Header + Search + Category Filters */}
      <div className="kb-rect-lavender flex flex-col gap-4 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/85 text-violet-800 ring-1 ring-violet-700/30 shadow-xs">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-mono text-[10px] font-bold tracking-wider text-violet-900 uppercase">
                Complete Leagues Archive
              </p>
              <h1 className="kb-font-news text-xl font-bold text-slate-950 sm:text-2xl">
                Leagues Directory &amp; Rules
              </h1>
              <p className="text-xs font-medium text-slate-700">
                History, playing rules, DRS quotas &amp; past champions from ICC
                to state T20 leagues
              </p>
            </div>
          </div>

          <span className="rounded-full border border-slate-900/15 bg-white/85 px-3 py-1 font-mono text-[11px] font-bold text-slate-800 tabular-nums-strict">
            Showing {filteredLeagues.length} of {leagues.length} leagues
          </span>
        </div>

        {/* Search Input */}
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-3.5 h-4 w-4 text-violet-800"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search any league, trophy, winner, or format..."
            aria-label="Search cricket leagues, trophies, winners, or formats"
            className="h-11 w-full rounded-xl border border-slate-900/20 bg-white pr-10 pl-10 text-sm text-slate-950 placeholder-slate-500 transition-colors focus:border-violet-700 focus:outline-none"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear league search"
              className="absolute right-1 inline-flex h-10 w-10 min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-950"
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
                className={`inline-flex min-h-[40px] shrink-0 items-center rounded-full border px-3.5 text-xs font-bold transition-colors ${
                  active
                    ? 'border-violet-900 bg-violet-800 text-white'
                    : 'border-slate-900/15 bg-white/80 text-slate-800 hover:border-violet-700 hover:bg-white'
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
          className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-900/15 bg-white/65 p-1 lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobilePanel === 'list'}
            onClick={() => setMobilePanel('list')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
              mobilePanel === 'list'
                ? 'bg-emerald-700 text-white'
                : 'text-slate-800 hover:text-slate-950'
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
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
              mobilePanel === 'chat'
                ? 'bg-violet-800 text-white'
                : 'text-slate-800 hover:text-slate-950'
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
              key={selectedLeague.id}
              ref={detailRef}
              aria-label={`${selectedLeague.name} details`}
              className="kb-rect-ivory kb-panel-unfold relative scroll-mt-24 rounded-2xl p-4 sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-emerald-700/40 bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-950 uppercase">
                    {categoryLabelMap.get(selectedLeague.category) ??
                      selectedLeague.category}
                  </span>
                  <span className="rounded-full border border-blue-700/35 bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold text-blue-950">
                    {GENDER_LABEL[selectedLeague.gender]}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${BALL_META[selectedLeague.ballType].badgeClass}`}
                  >
                    {BALL_META[selectedLeague.ballType].label}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={
                      selectedLeague.ballType === 'white'
                        ? 'kb-ball-contrast-halo'
                        : 'inline-flex'
                    }
                  >
                    <CricketBallBadge
                      size="sm"
                      variant={selectedLeague.ballType}
                      spinning={false}
                      title={BALL_META[selectedLeague.ballType].label}
                    />
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedLeagueId(null)}
                    aria-label="Close selected league panel"
                    className="inline-flex h-10 w-10 min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-900/20 bg-white text-slate-800 transition-colors hover:border-rose-600 hover:bg-rose-50 hover:text-rose-800"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <h2 className="kb-font-news mt-3 text-xl font-bold text-slate-950 sm:text-2xl">
                {selectedLeague.name}
              </h2>

              <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/15 bg-white/85 px-2.5 py-1 font-semibold text-slate-800">
                  <Scale
                    className="h-3.5 w-3.5 text-blue-700"
                    aria-hidden="true"
                  />
                  <span>{selectedLeague.governingBody}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/15 bg-white/85 px-2.5 py-1 font-mono font-semibold text-slate-800">
                  <Calendar
                    className="h-3.5 w-3.5 text-amber-700"
                    aria-hidden="true"
                  />
                  <span>Founded {selectedLeague.founded}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/15 bg-white/85 px-2.5 py-1 font-semibold text-slate-800">
                  {selectedLeague.format}
                </span>
              </div>

              <div className="mt-3 flex items-start gap-2 rounded-xl border border-sky-700/35 bg-sky-100/80 px-3.5 py-2.5 text-xs font-medium text-sky-950">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-sky-800"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-bold text-slate-950">DRS:</strong>{' '}
                  {selectedLeague.drsRule}
                </span>
              </div>

              <div className="kb-rect-sky mt-4 rounded-xl p-3.5">
                <h3 className="font-mono text-[10px] font-bold tracking-wider text-sky-950 uppercase">
                  Brief History
                </h3>
                <p className="mt-1 text-sm leading-relaxed font-medium text-slate-900">
                  {selectedLeague.briefHistory}
                </p>
              </div>

              <div className="kb-rect-mint mt-3.5 rounded-xl p-3.5">
                <h3 className="font-mono text-[10px] font-bold tracking-wider text-emerald-950 uppercase">
                  Key Rules
                </h3>
                <ul className="mt-2 flex flex-col gap-1.5">
                  {selectedLeague.keyRules.map((rule) => (
                    <li
                      key={rule}
                      className="flex items-start gap-2 text-xs leading-relaxed font-medium text-slate-900 sm:text-sm"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800"
                        aria-hidden="true"
                      />
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="mt-3.5 rounded-xl border border-amber-700/30 bg-amber-100/80 px-3.5 py-2 text-xs font-medium text-amber-950">
                <strong className="font-bold text-amber-950">Notable:</strong>{' '}
                {selectedLeague.notableFact}
              </p>

              {/* Previous Seasons Winners & Runners-Up Table */}
              {Array.isArray(selectedLeague.previousSeasons) &&
                selectedLeague.previousSeasons.length > 0 && (
                  <div className="kb-rect-sun mt-4 rounded-xl p-3.5">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <h3 className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-wider text-amber-950 uppercase">
                        <Trophy className="h-3.5 w-3.5 text-amber-800" aria-hidden="true" />
                        <span>Previous Seasons</span>
                      </h3>
                      <span className="rounded-full border border-amber-700/40 bg-white/85 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-950 tabular-nums-strict">
                        {selectedLeague.previousSeasons.length}{' '}
                        {selectedLeague.previousSeasons.length === 1
                          ? 'season'
                          : 'seasons'}
                      </span>
                    </div>

                    <div className="max-h-72 overflow-x-auto overflow-y-auto rounded-xl border border-slate-900/15 bg-white/90">
                      <table className="w-full min-w-[440px] border-collapse text-left text-xs">
                        <thead className="sticky top-0 z-10 border-b border-slate-900/15 bg-amber-100">
                          <tr className="font-mono text-[10px] font-bold tracking-wider text-slate-800 uppercase">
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
                        <tbody className="divide-y divide-slate-900/10">
                          {selectedLeague.previousSeasons.map((season, idx) => (
                            <tr
                              key={`${selectedLeague.id}-${season.seasonNumber}-${season.year}`}
                              className={
                                idx === 0
                                  ? 'bg-emerald-100/75 transition-colors hover:bg-emerald-100'
                                  : 'bg-white transition-colors hover:bg-amber-50'
                              }
                            >
                              <td className="px-3.5 py-2.5 whitespace-nowrap">
                                <span className="inline-flex rounded-md border border-slate-900/15 bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-900 tabular-nums-strict">
                                  {formatSeasonBadge(season.seasonNumber)}
                                </span>
                              </td>
                              <td className="px-3.5 py-2.5 font-mono text-[11px] font-semibold whitespace-nowrap text-slate-800 tabular-nums-strict">
                                {season.year}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-900">
                                  <Trophy
                                    className="h-3 w-3 shrink-0 text-amber-700"
                                    aria-hidden="true"
                                  />
                                  <span>{season.winner}</span>
                                </span>
                              </td>
                              <td className="px-3.5 py-2.5 font-medium text-slate-700">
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
              <div className="mt-4 border-t border-slate-900/15 pt-3.5">
                <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wider text-violet-900 uppercase">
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
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-violet-700/40 bg-violet-100 px-3 py-1.5 text-left text-xs font-bold text-violet-950 transition-colors hover:bg-violet-800 hover:text-white disabled:opacity-60"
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
              className="kb-rect-rose flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center"
            >
              <AlertCircle
                className="mb-2.5 h-7 w-7 text-rose-700"
                aria-hidden="true"
              />
              <h2 className="kb-font-news text-base font-bold text-slate-950">
                Could not load leagues directory
              </h2>
              <p className="mt-1 max-w-sm text-xs font-medium text-rose-900">
                {leaguesQuery.error instanceof Error
                  ? leaguesQuery.error.message
                  : 'Please check your connection and try again.'}
              </p>
              <button
                type="button"
                onClick={() => void leaguesQuery.refetch()}
                className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-rose-800"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : groupedLeagues.length === 0 ? (
            <div className="kb-rect-ivory flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
              <Search
                className="mb-2.5 h-6 w-6 text-slate-600"
                aria-hidden="true"
              />
              <p className="text-sm font-bold text-slate-900">
                No leagues match &ldquo;{searchQuery.trim()}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveFilter('all');
                }}
                className="mt-3 inline-flex min-h-[40px] items-center rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {groupedLeagues.map(({ category, items }, catIdx) => (
                <div key={category.id} className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <h2 className="font-mono text-[11px] font-bold tracking-wider text-sky-300 uppercase">
                      {category.label}
                    </h2>
                    <span className="font-mono text-[10px] text-slate-400">
                      {items.length}
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    {items.map((league, itemIdx) => {
                      const isSelected = league.id === selectedLeagueId;
                      const latestSeason = league.previousSeasons?.[0];
                      const rowRect =
                        LEAGUE_ROW_CYCLE[
                          (catIdx + itemIdx) % LEAGUE_ROW_CYCLE.length
                        ];
                      return (
                        <button
                          key={league.id}
                          type="button"
                          onClick={() => handleSelectLeague(league.id)}
                          aria-pressed={isSelected}
                          className={`${rowRect} group flex w-full items-center justify-between gap-3 rounded-2xl p-3.5 text-left transition-all sm:px-4 ${
                            isSelected
                              ? 'ring-2 ring-emerald-700 shadow-lg'
                              : 'hover:-translate-y-0.5 hover:shadow-lg'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={
                                league.ballType === 'white'
                                  ? 'kb-ball-contrast-halo shrink-0'
                                  : 'shrink-0'
                              }
                            >
                              <CricketBallBadge
                                size="sm"
                                variant={league.ballType}
                                spinning={false}
                                title={BALL_META[league.ballType].label}
                              />
                            </span>
                            <div className="min-w-0">
                              <p className="kb-font-news truncate text-sm font-bold text-slate-950 sm:text-base">
                                {league.name}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-slate-700">
                                <span className="truncate">
                                  {league.format} · Founded {league.founded}
                                </span>
                                {latestSeason && (
                                  <span className="inline-flex max-w-[220px] items-center gap-1 truncate rounded-full border border-amber-700/35 bg-white/85 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-950">
                                    <Trophy
                                      className="h-2.5 w-2.5 shrink-0 text-amber-700"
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
                                ? 'text-emerald-900'
                                : 'text-blue-900'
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
          className={`kb-rect-periwinkle flex h-[540px] flex-col overflow-hidden rounded-2xl lg:sticky lg:top-20 lg:col-span-5 lg:h-[calc(100vh-6rem)] xl:col-span-4 ${
            mobilePanel === 'list' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Chatbot Header & Scope Toggle */}
          <div className="flex flex-col gap-2.5 border-b border-slate-900/15 bg-white/60 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-700 text-white shadow-xs">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="kb-font-news text-sm font-bold text-slate-950">
                    Ask Leagues AI
                  </h2>
                  <p className="text-[10px] font-medium text-slate-700">
                    Rules, DRS quotas, history &amp; past winners
                  </p>
                </div>
              </div>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-900/15 bg-white px-3 text-[10px] font-bold text-slate-800 transition-colors hover:border-rose-600 hover:text-rose-800"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                  selectedLeague && !scopeAllLeagues
                    ? 'border-emerald-700/40 bg-emerald-100 text-emerald-950'
                    : 'border-blue-700/35 bg-sky-100 text-blue-950'
                }`}
              >
                <span className="truncate">{effectiveScopeLabel}</span>
              </span>

              {selectedLeague && (
                <button
                  type="button"
                  onClick={() => setScopeAllLeagues((prev) => !prev)}
                  className="inline-flex min-h-[40px] items-center rounded-full border border-slate-900/15 bg-white px-3 text-[10px] font-bold text-slate-800 transition-colors hover:border-violet-700 hover:text-violet-900"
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
                    className="mx-auto mb-2 h-6 w-6 text-violet-800"
                    aria-hidden="true"
                  />
                  <p className="kb-font-news text-sm font-bold text-slate-950">
                    Skip the reading — just ask
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-700">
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
                      className="flex min-h-[40px] items-center justify-between gap-2 rounded-xl border border-slate-900/15 bg-white/85 px-3 py-2 text-left text-xs font-semibold text-slate-900 transition-colors hover:border-violet-700 hover:bg-white disabled:opacity-60"
                    >
                      <span>{prompt}</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 shrink-0 text-violet-800"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className="flex flex-col gap-2">
                  <div className="max-w-[90%] self-end rounded-2xl rounded-br-sm border border-indigo-600/40 bg-indigo-100 px-3.5 py-2 text-xs font-semibold text-slate-950">
                    {msg.question}
                  </div>

                  {msg.pending ? (
                    <div className="self-start rounded-2xl rounded-bl-sm border border-slate-900/15 bg-white/90 px-3.5 py-2.5 text-xs font-semibold text-slate-800">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-700"
                          aria-hidden="true"
                        />
                        <span>Checking leagues archive...</span>
                      </span>
                    </div>
                  ) : msg.error ? (
                    <div
                      role="alert"
                      className="max-w-[95%] self-start rounded-2xl rounded-bl-sm border border-rose-700/45 bg-rose-100 px-3.5 py-2.5 text-xs font-semibold text-rose-950"
                    >
                      {msg.error}
                    </div>
                  ) : (
                    <div className="max-w-[96%] self-start rounded-2xl rounded-bl-sm border border-slate-900/15 bg-white/95 p-3 text-xs leading-relaxed font-medium text-slate-900 shadow-xs">
                      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                            msg.source === 'groq'
                              ? 'border-violet-700/40 bg-violet-100 text-violet-950'
                              : 'border-emerald-700/40 bg-emerald-100 text-emerald-950'
                          }`}
                        >
                          {msg.source === 'groq' ? 'Groq AI' : 'Instant Guide'}
                        </span>
                        {msg.matchedLeagueName && (
                          <span className="truncate rounded-full border border-slate-900/15 bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-800">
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
            className="flex items-center gap-2 border-t border-slate-900/15 bg-white/65 p-3"
          >
            <input
              type="text"
              value={draft}
              maxLength={MAX_QUESTION_LEN}
              disabled={askMutation.isPending}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about league rules, history, or winners..."
              aria-label="Ask about league rules, history, or winners"
              className="h-10 min-w-0 flex-1 rounded-xl border border-slate-900/20 bg-white px-3 text-xs text-slate-950 placeholder-slate-500 transition-colors focus:border-violet-700 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={askMutation.isPending || draft.trim().length < 2}
              aria-label="Send league question"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-white shadow-sm transition-colors hover:bg-violet-800 disabled:opacity-45"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </aside>
      </div>
    </section>
  );
}
