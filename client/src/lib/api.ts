import type {
  AskResponse,
  AuthResponse,
  Ball,
  ChatMessage,
  CreatePredictionPayload,
  HealthResponse,
  LeaderboardEntry,
  LoginPayload,
  MatchScorecard,
  MatchSummary,
  MeResponse,
  MyPredictionsResponse,
  Prediction,
  SendChatResponse,
  SignupPayload,
} from '../types/cricket';
import { buildApiUrl } from './env';

export const TOKEN_STORAGE_KEY = 'krikbuzz_token';

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function clearStoredToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore private-mode restrictions
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn;
}

export class ApiError extends Error {
  status: number;
  error: string;
  reason?: string;
  retryAfterSec?: number;
  data?: unknown;

  constructor(options: {
    status: number;
    error: string;
    reason?: string;
    retryAfterSec?: number;
    data?: unknown;
  }) {
    super(options.error);
    this.name = 'ApiError';
    this.status = options.status;
    this.error = options.error;
    this.reason = options.reason;
    this.retryAfterSec = options.retryAfterSec;
    this.data = options.data;
  }
}

const DEFAULT_TIMEOUT_MS = 12_000;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
  notifyUnauthorized?: boolean;
  timeoutMs?: number;
}

function parseRetryAfter(headerValue: string | null): number | undefined {
  if (!headerValue) {
    return undefined;
  }
  const asSeconds = Number(headerValue);
  if (Number.isFinite(asSeconds) && asSeconds > 0) {
    return Math.ceil(asSeconds);
  }
  const asDate = Date.parse(headerValue);
  if (!Number.isNaN(asDate)) {
    const diffSec = Math.ceil((asDate - Date.now()) / 1000);
    return diffSec > 0 ? diffSec : 1;
  }
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    auth = true,
    signal,
    notifyUnauthorized = true,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = options;
  const headers: Record<string, string> = {};

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const token = auth ? getStoredToken() : null;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  // Manual AbortController timeout bridge keeps compatibility with older mobile Safari
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId =
    timeoutMs > 0
      ? window.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;

  const forwardAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener('abort', forwardAbort, { once: true });
    }
  }

  let response: Response;
  let data: unknown = null;
  try {
    response = await fetch(buildApiUrl(path), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (response.status === 204) {
      return undefined as T;
    }

    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } catch (err) {
    if (timedOut) {
      throw new ApiError({
        status: 0,
        error: 'Request timed out. Please check your connection.',
      });
    }
    throw err;
  } finally {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
    }
    signal?.removeEventListener('abort', forwardAbort);
  }

  if (!response.ok) {
    const errorText =
      isRecord(data) && typeof data.error === 'string' && data.error.trim()
        ? data.error
        : `Request failed with status ${response.status}`;
    const reason =
      isRecord(data) && typeof data.reason === 'string' ? data.reason : undefined;
    const retryAfterSec =
      response.status === 429
        ? parseRetryAfter(response.headers.get('Retry-After'))
        : undefined;

    // Only auto-logout when a stored token was sent so wrong login passwords stay local
    if (response.status === 401 && token && notifyUnauthorized && unauthorizedHandler) {
      unauthorizedHandler();
    }

    throw new ApiError({
      status: response.status,
      error: errorText,
      reason,
      retryAfterSec,
      data,
    });
  }

  return data as T;
}

export function fetchHealth(): Promise<HealthResponse> {
  return request<HealthResponse>('/api/health', { auth: false });
}

export function signup(payload: SignupPayload): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/signup', {
    method: 'POST',
    body: payload,
    auth: false,
  });
}

export function login(payload: LoginPayload): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: payload,
    auth: false,
  });
}

export function fetchMe(opts?: { notifyUnauthorized?: boolean }): Promise<MeResponse> {
  return request<MeResponse>('/api/auth/me', {
    notifyUnauthorized: opts?.notifyUnauthorized ?? false,
  });
}

export function fetchMatches(): Promise<{ matches: MatchSummary[] }> {
  return request<{ matches: MatchSummary[] }>('/api/matches', { auth: false });
}

export function fetchMatch(matchId: string): Promise<{ match: MatchSummary }> {
  return request<{ match: MatchSummary }>(
    `/api/matches/${encodeURIComponent(matchId)}`,
    { auth: false }
  );
}

export function fetchBalls(
  matchId: string,
  opts?: { since?: number; limit?: number }
): Promise<{ balls: Ball[] }> {
  const params = new URLSearchParams();
  if (typeof opts?.since === 'number' && Number.isInteger(opts.since) && opts.since >= 0) {
    params.set('since', String(opts.since));
  }
  if (typeof opts?.limit === 'number' && Number.isInteger(opts.limit) && opts.limit > 0) {
    params.set('limit', String(opts.limit));
  }
  const qs = params.toString();
  const path = `/api/matches/${encodeURIComponent(matchId)}/balls${qs ? `?${qs}` : ''}`;
  return request<{ balls: Ball[] }>(path, { auth: false });
}

export function fetchScorecard(
  matchId: string
): Promise<{ scorecard: MatchScorecard }> {
  return request<{ scorecard: MatchScorecard }>(
    `/api/matches/${encodeURIComponent(matchId)}/scorecard`,
    { auth: false }
  );
}

export function simulateNextBall(
  matchId: string
): Promise<{ ball: Ball | null; match: MatchSummary }> {
  return request<{ ball: Ball | null; match: MatchSummary }>(
    `/api/matches/${encodeURIComponent(matchId)}/simulate`,
    { method: 'POST' }
  );
}

export function createPrediction(
  matchId: string,
  payload: CreatePredictionPayload
): Promise<{ prediction: Prediction }> {
  return request<{ prediction: Prediction }>(
    `/api/matches/${encodeURIComponent(matchId)}/predictions`,
    { method: 'POST', body: payload }
  );
}

export function fetchMyPredictions(
  matchId: string
): Promise<MyPredictionsResponse> {
  return request<MyPredictionsResponse>(
    `/api/matches/${encodeURIComponent(matchId)}/predictions/me`
  );
}

export function fetchLeaderboard(
  matchId: string
): Promise<{ leaderboard: LeaderboardEntry[] }> {
  return request<{ leaderboard: LeaderboardEntry[] }>(
    `/api/matches/${encodeURIComponent(matchId)}/leaderboard`,
    { auth: false }
  );
}

export function fetchChatHistory(
  matchId: string,
  limit?: number
): Promise<{ messages: ChatMessage[] }> {
  const qs =
    typeof limit === 'number' && Number.isInteger(limit) && limit > 0
      ? `?limit=${limit}`
      : '';
  return request<{ messages: ChatMessage[] }>(
    `/api/matches/${encodeURIComponent(matchId)}/chat${qs}`,
    { auth: false }
  );
}

export function sendChatMessage(
  matchId: string,
  text: string
): Promise<SendChatResponse> {
  return request<SendChatResponse>(
    `/api/matches/${encodeURIComponent(matchId)}/chat`,
    { method: 'POST', body: { text } }
  );
}

export function askMatchQuestion(
  matchId: string,
  question: string
): Promise<AskResponse> {
  return request<AskResponse>(
    `/api/matches/${encodeURIComponent(matchId)}/ask`,
    { method: 'POST', body: { question }, auth: false }
  );
}

// Cricket Leagues Directory, Rules & AI Q&A contracts (server/routes/rules.js)
export interface LeagueRuleCategory {
  id: string;
  label: string;
}

export interface LeagueSeasonRecord {
  seasonNumber: number | string;
  year: string;
  winner: string;
  runnerUp: string;
}

export interface LeagueRuleItem {
  id: string;
  name: string;
  shortName: string;
  category: string;
  gender: 'men' | 'women' | 'both';
  governingBody: string;
  founded: string;
  format: string;
  ballType: 'red' | 'white' | 'pink';
  drsRule: string;
  briefHistory: string;
  keyRules: string[];
  notableFact: string;
  previousSeasons: LeagueSeasonRecord[];
}

export interface RulesResponse {
  categories: LeagueRuleCategory[];
  leagues: LeagueRuleItem[];
}

export interface RulesAskResponse {
  answer: string;
  source: 'groq' | 'local';
  matchedLeagueId: string | null;
  matchedLeagueName: string | null;
}

export function fetchLeagueRules(query?: string): Promise<RulesResponse> {
  const trimmed = query?.trim();
  const qs = trimmed ? `?q=${encodeURIComponent(trimmed)}` : '';
  return request<RulesResponse>(`/api/leagues${qs}`, { auth: false });
}

export function askRulesAi(
  question: string,
  leagueId?: string
): Promise<RulesAskResponse> {
  const body: { question: string; leagueId?: string } = { question };
  if (leagueId && leagueId.trim()) {
    body.leagueId = leagueId.trim();
  }
  return request<RulesAskResponse>('/api/leagues/ask', {
    method: 'POST',
    body,
    auth: false,
  });
}

export const fetchLeaguesDirectory = fetchLeagueRules;
export const askLeaguesAi = askRulesAi;

// Cricket Stadiums catalog & grounded AI Q&A contracts (server/routes/stadiums.js)
export interface CricketStadiumItem {
  id: string;
  name: string;
  city: string;
  country: string;
  capacity: string;
  capacityNum: number;
  opened: string;
  homeTeams: string[];
  pitchProfile: string;
  notableFact: string;
  wikiTitle: string;
}

export interface StadiumsDirectoryResponse {
  countries: string[];
  stadiums: CricketStadiumItem[];
}

export interface StadiumsAskResponse {
  answer: string;
  source: 'groq' | 'local';
  matchedStadiumId: string | null;
  matchedStadiumName: string | null;
}

export function fetchCricketStadiums(opts?: {
  country?: string;
  q?: string;
}): Promise<StadiumsDirectoryResponse> {
  const params = new URLSearchParams();
  if (opts?.country && opts.country.trim() && opts.country.trim().toLowerCase() !== 'all') {
    params.set('country', opts.country.trim());
  }
  if (opts?.q && opts.q.trim()) {
    params.set('q', opts.q.trim());
  }
  const qs = params.toString();
  return request<StadiumsDirectoryResponse>(
    `/api/stadiums${qs ? `?${qs}` : ''}`,
    { auth: false }
  );
}

export function askStadiumsAi(
  question: string,
  stadiumId?: string,
  country?: string
): Promise<StadiumsAskResponse> {
  const body: { question: string; stadiumId?: string; country?: string } = {
    question,
  };
  if (stadiumId && stadiumId.trim()) {
    body.stadiumId = stadiumId.trim();
  }
  if (country && country.trim() && country.trim().toLowerCase() !== 'all') {
    body.country = country.trim();
  }
  return request<StadiumsAskResponse>('/api/stadiums/ask', {
    method: 'POST',
    body,
    auth: false,
  });
}
