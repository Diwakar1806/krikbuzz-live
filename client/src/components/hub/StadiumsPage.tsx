import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  ExternalLink,
  Globe2,
  MapPin,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  ApiError,
  askStadiumsAi,
  fetchCricketStadiums,
  type CricketStadiumItem,
} from '../../lib/api';

interface StadiumsPageProps {
  initialQuery?: string;
}

type FilterMode = 'all' | 'country';

interface ChatEntry {
  id: string;
  question: string;
  answer?: string;
  source?: 'groq' | 'local';
  matchedStadiumName?: string | null;
  error?: string;
  pending?: boolean;
}

const MAX_QUESTION_LEN = 300;
const PHOTO_CACHE_PREFIX = 'krikbuzz_stadium_photo_v1:';
const memoryPhotoCache = new Map<string, string>();

const DEFAULT_STARTER_PROMPTS: readonly string[] = [
  'Largest cricket stadium?',
  'Best spin pitches in India?',
  "MCG vs Lord's history",
  'Stadiums in Australia',
];

const STADIUM_CAPTION_CYCLE = [
  'kb-rect-sky',
  'kb-rect-sun',
  'kb-rect-peach',
  'kb-rect-lavender',
  'kb-rect-aqua',
  'kb-rect-rose',
  'kb-rect-lime',
  'kb-rect-coral',
  'kb-rect-periwinkle',
  'kb-rect-orchid',
] as const;

function getInitials(text: string): string {
  const parts = text.trim().split(/[\s,]+/).filter(Boolean);
  if (parts.length === 0) return 'CS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function readCachedStadiumPhoto(wikiTitle: string): string | null {
  const memHit = memoryPhotoCache.get(wikiTitle);
  if (memHit) return memHit;
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.sessionStorage.getItem(
      `${PHOTO_CACHE_PREFIX}${wikiTitle}`
    );
    if (stored && /^https?:\/\//i.test(stored)) {
      memoryPhotoCache.set(wikiTitle, stored);
      return stored;
    }
  } catch {
    // Ignore storage access errors in private browsing
  }
  return null;
}

function writeCachedStadiumPhoto(wikiTitle: string, url: string): void {
  memoryPhotoCache.set(wikiTitle, url);
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(`${PHOTO_CACHE_PREFIX}${wikiTitle}`, url);
  } catch {
    // Ignore storage quota restrictions
  }
}

function StadiumFallbackBackdrop({
  city,
  country,
}: {
  city: string;
  country: string;
}) {
  const uid = useId().replace(/:/g, '');
  const turfId = `${uid}-turf`;
  const lightLId = `${uid}-light-l`;
  const lightRId = `${uid}-light-r`;
  const monogram = getInitials(city || country);
  return (
    <div
      aria-hidden="true"
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#071525] via-[#0b2330] to-[#081a18]"
    >
      <svg
        viewBox="0 0 320 200"
        className="absolute inset-0 h-full w-full opacity-90"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <radialGradient id={turfId} cx="50%" cy="88%" r="58%">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.48" />
            <stop offset="55%" stopColor="#059669" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#020617" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={lightLId} cx="16%" cy="18%" r="36%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={lightRId} cx="84%" cy="18%" r="36%">
            <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="320" height="200" fill={`url(#${lightLId})`} />
        <rect width="320" height="200" fill={`url(#${lightRId})`} />
        <ellipse cx="160" cy="176" rx="150" ry="62" fill={`url(#${turfId})`} />

        {/* Floodlight pylons */}
        <path d="M46 122 L52 38 M274 122 L268 38" stroke="#475569" strokeWidth="3" />
        <rect x="38" y="28" width="28" height="12" rx="3" fill="#bae6fd" fillOpacity="0.82" />
        <rect x="254" y="28" width="28" height="12" rx="3" fill="#fde68a" fillOpacity="0.82" />

        {/* Curved stadium bowl tiers */}
        <path
          d="M16 146 Q160 66 304 146"
          fill="none"
          stroke="#38bdf8"
          strokeOpacity="0.28"
          strokeWidth="2"
        />
        <path
          d="M28 160 Q160 92 292 160"
          fill="none"
          stroke="#94a3b8"
          strokeOpacity="0.26"
          strokeWidth="2"
        />
        <ellipse
          cx="160"
          cy="178"
          rx="116"
          ry="34"
          fill="none"
          stroke="#34d399"
          strokeOpacity="0.36"
          strokeWidth="1.6"
        />
        <rect x="154" y="156" width="12" height="26" rx="2" fill="#e2e8f0" fillOpacity="0.22" />
      </svg>

      <span className="relative inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-stadium-deep/65 font-display text-sm font-extrabold tracking-wide text-slate-100 shadow-lg backdrop-blur-sm">
        {monogram}
      </span>
    </div>
  );
}

function StadiumPhoto({ stadium }: { stadium: CricketStadiumItem }) {
  const [imgUrl, setImgUrl] = useState<string | null>(() =>
    readCachedStadiumPhoto(stadium.wikiTitle)
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (imgUrl || failed || !stadium.wikiTitle) return;

    const controller = new AbortController();
    let active = true;

    async function loadThumbnail() {
      try {
        const endpoint = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
          stadium.wikiTitle
        )}`;
        const response = await fetch(endpoint, { signal: controller.signal });
        if (!response.ok) {
          return;
        }
        const data: unknown = await response.json();
        if (!active || typeof data !== 'object' || data === null) return;

        const record = data as Record<string, unknown>;
        const thumbObj =
          typeof record.thumbnail === 'object' && record.thumbnail !== null
            ? (record.thumbnail as Record<string, unknown>)
            : null;
        const origObj =
          typeof record.originalimage === 'object' &&
          record.originalimage !== null
            ? (record.originalimage as Record<string, unknown>)
            : null;
        const candidate =
          typeof thumbObj?.source === 'string'
            ? thumbObj.source
            : typeof origObj?.source === 'string'
              ? origObj.source
              : null;

        if (candidate && /^https?:\/\//i.test(candidate)) {
          writeCachedStadiumPhoto(stadium.wikiTitle, candidate);
          setImgUrl(candidate);
        }
      } catch {
        // Ignore network/abort errors and keep the architectural SVG backdrop
      }
    }

    void loadThumbnail();

    return () => {
      active = false;
      controller.abort();
    };
  }, [stadium.wikiTitle, imgUrl, failed]);

  if (!imgUrl || failed) {
    return (
      <StadiumFallbackBackdrop city={stadium.city} country={stadium.country} />
    );
  }

  return (
    <img
      src={imgUrl}
      alt={stadium.name}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
    />
  );
}

export function StadiumsPage({ initialQuery = '' }: StadiumsPageProps) {
  const [searchQuery, setSearchQuery] = useState(() => initialQuery);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [selectedCountry, setSelectedCountry] = useState<string>('');
  const [focusedStadium, setFocusedStadium] =
    useState<CricketStadiumItem | null>(null);
  const [scopeAllStadiums, setScopeAllStadiums] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'grid' | 'chat'>('grid');
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<ChatEntry[]>([]);

  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const entryCounterRef = useRef(0);

  const stadiumsQuery = useQuery({
    queryKey: ['cricket-stadiums'],
    queryFn: () => fetchCricketStadiums(),
    staleTime: 5 * 60_000,
  });

  const countries = useMemo(
    () => stadiumsQuery.data?.countries ?? [],
    [stadiumsQuery.data?.countries]
  );
  const stadiums = useMemo(
    () => stadiumsQuery.data?.stadiums ?? [],
    [stadiumsQuery.data?.stadiums]
  );

  const countryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of stadiums) {
      map.set(s.country, (map.get(s.country) ?? 0) + 1);
    }
    return map;
  }, [stadiums]);

  const filteredStadiums = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return stadiums.filter((s) => {
      if (filterMode === 'country' && selectedCountry) {
        if (s.country !== selectedCountry) return false;
      }
      if (!needle) return true;
      const blob = [
        s.name,
        s.city,
        s.country,
        s.capacity,
        s.opened,
        s.pitchProfile,
        ...s.homeTeams,
      ]
        .join(' ')
        .toLowerCase();
      return blob.includes(needle);
    });
  }, [stadiums, filterMode, selectedCountry, searchQuery]);

  const handleSelectAllMode = () => {
    setFilterMode('all');
    setSelectedCountry('');
  };

  const handleSelectCountryMode = () => {
    setFilterMode('country');
    if (!selectedCountry) {
      setSelectedCountry(countries[0] ?? 'India');
    }
  };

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
      stadiumId,
      country,
    }: {
      entryId: string;
      question: string;
      stadiumId?: string;
      country?: string;
    }) => askStadiumsAi(question, stadiumId, country),
    onSuccess: (data, variables) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === variables.entryId
            ? {
                ...msg,
                pending: false,
                answer: data.answer,
                source: data.source,
                matchedStadiumName: data.matchedStadiumName,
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
          : 'Could not reach the Ask Stadiums AI assistant right now. Please try again.';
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

  const submitQuestion = (rawQuestion: string) => {
    const cleaned = rawQuestion.trim();
    if (cleaned.length < 2 || cleaned.length > MAX_QUESTION_LEN) return;
    if (askMutation.isPending) return;

    const stadiumIdToSend =
      !scopeAllStadiums && focusedStadium ? focusedStadium.id : undefined;
    const countryToSend =
      !scopeAllStadiums && filterMode === 'country' && selectedCountry
        ? selectedCountry
        : undefined;

    entryCounterRef.current += 1;
    const entryId = `stadium-q-${entryCounterRef.current}`;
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
      stadiumId: stadiumIdToSend,
      country: countryToSend,
    });
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitQuestion(draft);
  };

  const handlePinStadium = (stadium: CricketStadiumItem) => {
    setFocusedStadium(stadium);
    setScopeAllStadiums(false);
    setMobilePanel('chat');
  };

  const starterPrompts = useMemo<readonly string[]>(() => {
    if (focusedStadium && !scopeAllStadiums) {
      return [
        `Pitch profile & capacity of ${focusedStadium.name}?`,
        `Who are the home teams at ${focusedStadium.name}?`,
        `When did ${focusedStadium.name} open?`,
        `Notable fact about ${focusedStadium.name}?`,
      ];
    }
    if (filterMode === 'country' && selectedCountry && !scopeAllStadiums) {
      return [
        `Stadiums in ${selectedCountry}`,
        `Largest stadium in ${selectedCountry}?`,
        `Best pitch conditions in ${selectedCountry}?`,
        `Oldest venue in ${selectedCountry}?`,
      ];
    }
    return DEFAULT_STARTER_PROMPTS;
  }, [focusedStadium, filterMode, selectedCountry, scopeAllStadiums]);

  const activeScopeLabel = scopeAllStadiums
    ? 'All Stadiums'
    : focusedStadium
      ? `Pinned: ${focusedStadium.name}`
      : filterMode === 'country' && selectedCountry
        ? `Country: ${selectedCountry}`
        : 'All Stadiums';

  const hasCustomScope =
    Boolean(focusedStadium) || (filterMode === 'country' && Boolean(selectedCountry));

  return (
    <section
      aria-label="Cricket stadiums directory and AI assistant"
      className="flex w-full flex-col gap-5 pb-8"
    >
      {/* Header, Search & 2-Mode Filter Controls */}
      <div className="kb-rect-mint flex flex-col gap-4 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/85 text-emerald-800 ring-1 ring-emerald-700/30 shadow-xs">
              <Globe2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-mono text-[10px] font-bold tracking-wider text-emerald-900 uppercase">
                Global Venues Guide
              </p>
              <h1 className="kb-font-grotesk text-lg font-extrabold text-slate-950 sm:text-xl">
                Cricket Stadiums
              </h1>
              <p className="text-xs font-medium text-slate-700">
                Click any ground to search on Google in a new tab, or pin it to
                Ask Stadiums AI
              </p>
            </div>
          </div>

          <span className="kb-font-odi rounded-full border border-slate-900/15 bg-white/85 px-3 py-1 text-xs font-bold text-slate-800 tabular-nums-strict">
            Showing {filteredStadiums.length} of {stadiums.length} stadiums
          </span>
        </div>

        {/* Search Input */}
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-3.5 h-4 w-4 text-emerald-800"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search stadiums by name, city, or country..."
            aria-label="Search stadiums by name, city, or country"
            className="h-11 w-full rounded-xl border border-slate-900/20 bg-white pr-10 pl-10 text-sm text-slate-950 placeholder-slate-500 transition-colors focus:border-emerald-700 focus:outline-none"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear stadium search"
              className="absolute right-1 inline-flex h-10 w-10 min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-950"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Two Top Filter Modes: All | Select Country */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Stadium filter mode"
            className="inline-flex rounded-full border border-slate-900/15 bg-white/75 p-1"
          >
            <button
              type="button"
              aria-pressed={filterMode === 'all'}
              onClick={handleSelectAllMode}
              className={`min-h-[40px] rounded-full px-4 text-xs font-bold transition-colors ${
                filterMode === 'all'
                  ? 'bg-emerald-800 text-white'
                  : 'text-slate-800 hover:text-slate-950'
              }`}
            >
              All
            </button>
            <button
              type="button"
              aria-pressed={filterMode === 'country'}
              onClick={handleSelectCountryMode}
              className={`min-h-[40px] rounded-full px-4 text-xs font-bold transition-colors ${
                filterMode === 'country'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-800 hover:text-slate-950'
              }`}
            >
              Select Country
            </button>
          </div>

          {filterMode === 'country' && (
            <select
              aria-label="Select country"
              value={selectedCountry}
              onChange={(event) => {
                setSelectedCountry(event.target.value);
                setScopeAllStadiums(false);
              }}
              className="h-[44px] min-w-[200px] rounded-xl border border-blue-700/40 bg-white px-3.5 text-xs font-bold text-slate-950 transition-colors focus:border-emerald-700 focus:outline-none"
            >
              {countries.map((country) => (
                <option key={country} value={country} className="bg-white text-slate-950">
                  {country} ({countryCounts.get(country) ?? 0})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Mobile Panel Toggle */}
        <div
          role="tablist"
          aria-label="Stadiums workspace view"
          className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-900/15 bg-white/65 p-1 lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobilePanel === 'grid'}
            onClick={() => setMobilePanel('grid')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
              mobilePanel === 'grid'
                ? 'bg-emerald-800 text-white'
                : 'text-slate-800 hover:text-slate-950'
            }`}
          >
            <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Stadiums ({filteredStadiums.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePanel === 'chat'}
            onClick={() => setMobilePanel('chat')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
              mobilePanel === 'chat'
                ? 'bg-teal-800 text-white'
                : 'text-slate-800 hover:text-slate-950'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ask Stadiums AI</span>
          </button>
        </div>
      </div>

      {/* Two-Column Desktop Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Left-to-Right Stadium Cards Grid */}
        <div
          className={`min-w-0 lg:col-span-7 xl:col-span-8 ${
            mobilePanel === 'chat' ? 'hidden lg:block' : 'block'
          }`}
        >
          {stadiumsQuery.isPending && !stadiumsQuery.data ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="glass-card overflow-hidden rounded-2xl"
                >
                  <div className="aspect-[16/10] w-full animate-shimmer" />
                  <div className="space-y-2 p-3.5">
                    <div className="h-4 w-3/4 animate-shimmer rounded" />
                    <div className="h-3 w-1/2 animate-shimmer rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : stadiumsQuery.isError && !stadiumsQuery.data ? (
            <div
              role="alert"
              className="kb-rect-rose flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center"
            >
              <AlertCircle
                className="mb-2.5 h-7 w-7 text-rose-700"
                aria-hidden="true"
              />
              <h2 className="kb-font-grotesk text-base font-bold text-slate-950">
                Could not load cricket stadiums
              </h2>
              <p className="mt-1 max-w-sm text-xs font-medium text-rose-900">
                {stadiumsQuery.error instanceof Error
                  ? stadiumsQuery.error.message
                  : 'Please check your connection and try again.'}
              </p>
              <button
                type="button"
                onClick={() => void stadiumsQuery.refetch()}
                className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-rose-800"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : filteredStadiums.length === 0 ? (
            <div className="kb-rect-ivory flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
              <Search
                className="mb-2.5 h-6 w-6 text-slate-600"
                aria-hidden="true"
              />
              <p className="text-sm font-bold text-slate-900">
                No stadiums match your search
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  handleSelectAllMode();
                }}
                className="mt-3 inline-flex min-h-[40px] items-center rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredStadiums.map((stadium, idx) => {
                const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(
                  `${stadium.name} ${stadium.city} cricket stadium`
                )}`;
                const isPinned = focusedStadium?.id === stadium.id;
                const captionRect =
                  STADIUM_CAPTION_CYCLE[idx % STADIUM_CAPTION_CYCLE.length];

                return (
                  <div
                    key={stadium.id}
                    className={`kb-stadium-glint group relative flex flex-col overflow-hidden rounded-2xl border transition-all duration-200 ${
                      isPinned
                        ? 'border-violet-400 ring-2 ring-violet-500/70'
                        : 'border-white/15'
                    }`}
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-stadium-deep">
                      <StadiumPhoto key={stadium.wikiTitle} stadium={stadium} />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-stadium-deep/85 to-transparent"
                      />

                      <span className="kb-font-odi pointer-events-none absolute top-2.5 left-2.5 rounded-full border border-slate-900/20 bg-white/92 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-slate-950 shadow-xs">
                        {stadium.country}
                      </span>

                      <span className="pointer-events-none absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full border border-sky-400/60 bg-slate-950/85 px-2 py-0.5 text-[10px] font-semibold text-sky-200 opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                        <span>Google</span>
                        <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                      </span>

                      {/* Sibling corner button pinned cleanly over the photo above the stretched link */}
                      <button
                        type="button"
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          handlePinStadium(stadium);
                        }}
                        aria-label={`Ask AI about ${stadium.name}`}
                        className={`absolute right-2 bottom-2 z-20 inline-flex min-h-[40px] items-center gap-1 rounded-full border px-3 text-[11px] font-bold backdrop-blur-md transition-colors ${
                          isPinned
                            ? 'border-violet-300 bg-violet-700 text-white'
                            : 'border-white/25 bg-slate-950/85 text-violet-100 hover:border-violet-400 hover:bg-violet-700 hover:text-white'
                        }`}
                      >
                        <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>{isPinned ? 'Pinned' : 'Ask AI'}</span>
                      </button>
                    </div>

                    <a
                      href={googleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${captionRect} flex flex-1 flex-col justify-between gap-1.5 border-t-0 p-3.5 after:absolute after:inset-0 after:z-10 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-700`}
                    >
                      <h2 className="kb-font-grotesk line-clamp-2 text-sm font-bold leading-snug text-slate-950 transition-colors group-hover:text-blue-900">
                        {stadium.name}
                      </h2>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-700">
                        <span className="inline-flex min-w-0 items-center gap-1 truncate">
                          <MapPin
                            className="h-3 w-3 shrink-0 text-blue-800"
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {stadium.city}, {stadium.country}
                          </span>
                        </span>
                        <span className="kb-font-odi inline-flex shrink-0 items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-bold text-slate-950 tabular-nums-strict">
                          <Users
                            className="h-3 w-3 text-emerald-800"
                            aria-hidden="true"
                          />
                          {stadium.capacity}
                        </span>
                      </div>
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Sticky Ask Stadiums AI Chatbot */}
        <aside
          aria-label="Ask Stadiums AI assistant"
          className={`kb-rect-aqua flex h-[540px] flex-col overflow-hidden rounded-2xl lg:sticky lg:top-20 lg:col-span-5 lg:h-[calc(100vh-6rem)] xl:col-span-4 ${
            mobilePanel === 'grid' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Header & Scope Toggle */}
          <div className="flex flex-col gap-2.5 border-b border-slate-900/15 bg-white/60 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-800 text-white shadow-xs">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="kb-font-grotesk text-sm font-bold text-slate-950">
                    Ask Stadiums AI
                  </h2>
                  <p className="text-[10px] font-medium text-slate-700">
                    Capacities, pitches, history &amp; records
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

            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex max-w-full items-center gap-1 truncate rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                  !scopeAllStadiums && focusedStadium
                    ? 'border-violet-700/40 bg-violet-100 text-violet-950'
                    : !scopeAllStadiums &&
                        filterMode === 'country' &&
                        selectedCountry
                      ? 'border-emerald-700/40 bg-emerald-100 text-emerald-950'
                      : 'border-blue-700/35 bg-sky-100 text-blue-950'
                }`}
              >
                <span className="truncate">{activeScopeLabel}</span>
              </span>

              {focusedStadium && (
                <button
                  type="button"
                  onClick={() => setFocusedStadium(null)}
                  aria-label="Unpin stadium"
                  className="inline-flex min-h-[40px] items-center rounded-full border border-slate-900/15 bg-white px-3 text-[10px] font-bold text-slate-800 transition-colors hover:border-rose-600 hover:text-rose-800"
                >
                  Unpin
                </button>
              )}

              {hasCustomScope && (
                <button
                  type="button"
                  onClick={() => setScopeAllStadiums((prev) => !prev)}
                  className="inline-flex min-h-[40px] items-center rounded-full border border-slate-900/15 bg-white px-3 text-[10px] font-bold text-slate-800 transition-colors hover:border-blue-700 hover:text-blue-900"
                >
                  {scopeAllStadiums ? 'Use Active Scope' : 'All Stadiums'}
                </button>
              )}
            </div>
          </div>

          {/* Q&A Stream */}
          <div
            ref={chatScrollRef}
            role="log"
            aria-live="polite"
            aria-label="Stadiums AI conversation"
            className="flex flex-1 flex-col gap-3 overflow-y-auto p-3.5 sm:p-4"
          >
            {messages.length === 0 ? (
              <div className="flex flex-1 flex-col justify-center gap-4">
                <div className="text-center">
                  <Sparkles
                    className="mx-auto mb-2 h-6 w-6 text-teal-800"
                    aria-hidden="true"
                  />
                  <p className="kb-font-grotesk text-sm font-bold text-slate-950">
                    Explore any cricket ground
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-700">
                    Ask about pitch behavior, seating capacity, home teams, or
                    iconic venue history.
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={askMutation.isPending}
                      onClick={() => submitQuestion(prompt)}
                      className="flex min-h-[40px] items-center justify-between gap-2 rounded-xl border border-slate-900/15 bg-white/85 px-3 py-2 text-left text-xs font-semibold text-slate-900 transition-colors hover:border-teal-700 hover:bg-white disabled:opacity-60"
                    >
                      <span>{prompt}</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 shrink-0 text-teal-800"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className="flex flex-col gap-2">
                  <div className="max-w-[90%] self-end rounded-2xl rounded-br-sm border border-sky-600/45 bg-sky-100 px-3.5 py-2 text-xs font-semibold text-slate-950">
                    {msg.question}
                  </div>

                  {msg.pending ? (
                    <div className="self-start rounded-2xl rounded-bl-sm border border-slate-900/15 bg-white/90 px-3.5 py-2.5 text-xs font-semibold text-slate-800">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal-700"
                          aria-hidden="true"
                        />
                        <span>Checking stadium guide...</span>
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
                        {msg.matchedStadiumName && (
                          <span className="truncate rounded-full border border-slate-900/15 bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-800">
                            {msg.matchedStadiumName}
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
              placeholder="Ask about any stadium, pitch, or capacity..."
              aria-label="Ask about any stadium, pitch, or capacity"
              className="h-10 min-w-0 flex-1 rounded-xl border border-slate-900/20 bg-white px-3 text-xs text-slate-950 placeholder-slate-500 transition-colors focus:border-teal-700 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={askMutation.isPending || draft.trim().length < 2}
              aria-label="Send stadium question"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-white shadow-sm transition-colors hover:bg-teal-800 disabled:opacity-45"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </aside>
      </div>
    </section>
  );
}
