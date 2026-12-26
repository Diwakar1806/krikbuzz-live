import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  MessageSquare,
  PanelRightClose,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { useChatHistoryQuery } from '../../hooks/useCricketQueries';
import type { MatchSummary } from '../../types/cricket';
import { getBroadcastTheme } from '../../utils/broadcastTheme';
import { ShinyText } from '../ui/ShinyText';
import { ChatComposer } from './ChatComposer';
import { ChatMessageItem } from './ChatMessageItem';

interface ChatSectionProps {
  matchId: string;
  match: MatchSummary | null;
  layout?: 'page' | 'rail';
  onCloseRail?: () => void;
}

const CHAT_MAX_LENGTH = 300;
const GROUP_WINDOW_MS = 2 * 60 * 1000;
const NEAR_BOTTOM_THRESHOLD_PX = 96;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

export function ChatSection({
  matchId,
  match,
  layout = 'page',
  onCloseRail,
}: ChatSectionProps) {
  const { user } = useAuth();
  const chatQuery = useChatHistoryQuery(matchId, 100);
  const messages = useMemo(() => chatQuery.data ?? [], [chatQuery.data]);
  const isRail = layout === 'rail';

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const hasInitialScrolledRef = useRef(false);
  const prevLastIdRef = useRef<string | null>(null);
  const forceScrollNextRef = useRef(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const scrollToBottom = useCallback((instant = false) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: instant || prefersReducedMotion() ? 'auto' : 'smooth',
    });
    isNearBottomRef.current = true;
    forceScrollNextRef.current = false;
    setUnreadCount(0);
  }, []);

  // Track scroll position to pause auto-scroll when the user reads older messages
  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distance < NEAR_BOTTOM_THRESHOLD_PX;
    isNearBottomRef.current = nearBottom;
    if (nearBottom) {
      setUnreadCount(0);
    }
  }, []);

  useEffect(() => {
    if (messages.length === 0) {
      prevLastIdRef.current = null;
      return;
    }

    const latestId = messages[messages.length - 1].id;
    const prevId = prevLastIdRef.current;

    if (!hasInitialScrolledRef.current) {
      hasInitialScrolledRef.current = true;
      prevLastIdRef.current = latestId;
      scrollToBottom(true);
      return;
    }

    if (latestId === prevId) {
      return;
    }

    const prevIndex = prevId
      ? messages.findIndex((msg) => msg.id === prevId)
      : -1;
    const addedCount =
      prevIndex >= 0 ? messages.length - 1 - prevIndex : 1;
    prevLastIdRef.current = latestId;

    if (forceScrollNextRef.current || isNearBottomRef.current) {
      forceScrollNextRef.current = false;
      scrollToBottom(false);
    } else if (addedCount > 0) {
      setUnreadCount((count) => count + addedCount);
    }
  }, [messages, scrollToBottom]);

  const handleOwnMessageSent = useCallback(() => {
    forceScrollNextRef.current = true;
    // Also scroll immediately in case WS arrived before REST resolved
    window.requestAnimationFrame(() => scrollToBottom(false));
  }, [scrollToBottom]);

  const activeInnings = match
    ? match.innings[Math.max(0, match.currentInnings - 1)]
    : null;
  const theme = getBroadcastTheme(match?.format, match?.ballType);

  const streamContent =
    chatQuery.isPending && !chatQuery.data ? (
      <div className="flex flex-col gap-3">
        <div className="h-12 w-3/4 animate-shimmer rounded-2xl" />
        <div className="ml-auto h-12 w-2/3 animate-shimmer rounded-2xl" />
        <div className="h-12 w-4/5 animate-shimmer rounded-2xl" />
        <div className="h-12 w-1/2 animate-shimmer rounded-2xl" />
      </div>
    ) : chatQuery.isError && !chatQuery.data ? (
      <div
        role="alert"
        className="flex h-full flex-col items-center justify-center text-center"
      >
        <AlertCircle
          className="mb-2 h-6 w-6 text-rose-700"
          aria-hidden="true"
        />
        <p className="text-sm font-bold text-slate-950">
          Could not load fan chat
        </p>
        <p className="mt-1 text-xs font-medium text-rose-900">
          {chatQuery.error instanceof Error
            ? chatQuery.error.message
            : 'Please retry in a moment.'}
        </p>
        <button
          type="button"
          onClick={() => void chatQuery.refetch()}
          className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      </div>
    ) : messages.length === 0 ? (
      <div className="flex h-full flex-col items-center justify-center px-4 text-center">
        <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/85 text-blue-800 ring-1 ring-sky-600/35 shadow-xs">
          <MessageSquare className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="font-display text-sm font-bold text-slate-950">
          No messages yet — cheer the first delivery!
        </p>
        <p className="mt-1 max-w-xs text-xs font-medium text-slate-700">
          React to boundaries, wickets, and tight overs in real time.
        </p>
      </div>
    ) : (
      <div className="flex flex-col">
        {messages.map((msg, idx) => {
          const prev = idx > 0 ? messages[idx - 1] : null;
          const timeGap = prev
            ? Math.abs(
                Date.parse(msg.createdAt) - Date.parse(prev.createdAt)
              )
            : Number.POSITIVE_INFINITY;
          const isGroupedWithPrev = Boolean(
            prev && prev.userId === msg.userId && timeGap < GROUP_WINDOW_MS
          );

          return (
            <ChatMessageItem
              key={msg.id}
              message={msg}
              isOwn={Boolean(user && msg.userId === user.id)}
              isGroupedWithPrev={isGroupedWithPrev}
              compact={isRail}
            />
          );
        })}
      </div>
    );

  const unreadPill = unreadCount > 0 && (
    <div
      className={`pointer-events-none absolute inset-x-0 flex justify-center ${
        isRail ? 'bottom-2' : 'bottom-3'
      }`}
    >
      <button
        type="button"
        onClick={() => scrollToBottom(false)}
        className="pointer-events-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-gradient-to-r from-neon-sky to-neon-emerald px-4 py-1.5 text-xs font-bold text-stadium-deep shadow-[0_8px_24px_rgba(14,165,233,0.4)] transition-transform hover:scale-105"
      >
        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
        <span>
          {unreadCount} new {unreadCount === 1 ? 'message' : 'messages'}
        </span>
      </button>
    </div>
  );

  if (isRail) {
    return (
      <section
        aria-label="Live fan chat panel"
        className={`${theme.rects.chatRail} flex h-full flex-col overflow-hidden rounded-2xl`}
      >
        {/* Pinned Top Bar (YouTube Live style) */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-900/15 bg-white/55 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span className="animate-live-pulse absolute inline-flex h-full w-full rounded-full bg-emerald-600" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-700" />
            </span>
            <h2 className="truncate font-display text-sm font-bold text-slate-950">
              Live chat
            </h2>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-700/40 bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-950">
              <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
              AI Moderated
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="rounded-full border border-slate-900/15 bg-white/80 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-800 tabular-nums-strict">
              {messages.length}
            </span>
            <button
              type="button"
              onClick={() => void chatQuery.refetch()}
              aria-label="Refresh chat messages"
              title="Refresh chat"
              className="inline-flex h-10 w-10 min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-900/15 bg-white/80 text-slate-800 transition-colors hover:border-blue-600 hover:bg-white"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${chatQuery.isFetching ? 'animate-spin text-blue-700' : ''}`}
                aria-hidden="true"
              />
            </button>
            {onCloseRail && (
              <button
                type="button"
                onClick={onCloseRail}
                aria-label="Hide live chat"
                title="Hide chat"
                className="inline-flex h-10 w-10 min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-900/15 bg-white/80 text-slate-800 transition-colors hover:border-rose-600 hover:bg-white"
              >
                <PanelRightClose className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Middle Scrollable Feed */}
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            role="log"
            aria-live="polite"
            aria-label="Live fan chat messages"
            className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5"
          >
            {streamContent}
          </div>
          {unreadPill}
        </div>

        {/* Pinned Bottom Composer */}
        <div className="shrink-0 border-t border-slate-900/15 bg-white/65 p-3">
          <ChatComposer
            matchId={matchId}
            maxLength={CHAT_MAX_LENGTH}
            onMessageSent={handleOwnMessageSent}
            compact
          />
          <p className="mt-1.5 text-center text-[10px] font-medium text-slate-700">
            AI-moderated · Friendly banter · 5 msgs / 10s
          </p>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight sm:text-xl">
            <ShinyText text="LIVE FAN LOUNGE" tone="sky" />
          </h2>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1 rounded-full border border-neon-emerald/35 bg-neon-emerald/12 px-2 py-0.5 font-semibold text-neon-emerald-bright">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              AI Moderated
            </span>
            {activeInnings && (
              <span className="font-mono text-slate-400 tabular-nums-strict">
                {activeInnings.shortName} · {activeInnings.runs}/
                {activeInnings.wickets}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full border border-stadium-border bg-stadium-card/80 px-2.5 py-1 font-mono text-[11px] text-slate-300 tabular-nums-strict">
            {messages.length} {messages.length === 1 ? 'msg' : 'msgs'}
          </span>
          <button
            type="button"
            onClick={() => void chatQuery.refetch()}
            aria-label="Refresh chat messages"
            title="Refresh chat"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-stadium-border bg-stadium-card/80 text-slate-300 transition-colors hover:border-neon-sky/45 hover:text-white"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${chatQuery.isFetching ? 'animate-spin text-neon-sky-bright' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* Chat Stream */}
      <div className="relative">
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          role="log"
          aria-live="polite"
          aria-label="Live fan chat messages"
          className={`${theme.rects.chatRail} h-[50vh] max-h-[540px] min-h-[300px] overflow-y-auto rounded-2xl p-3.5 sm:h-[56vh] sm:p-4`}
        >
          {streamContent}
        </div>
        {unreadPill}
      </div>

      {/* Docked Composer */}
      <ChatComposer
        matchId={matchId}
        maxLength={CHAT_MAX_LENGTH}
        onMessageSent={handleOwnMessageSent}
      />

      <p className="text-center text-[11px] text-slate-400">
        AI-moderated · Friendly cricket banter welcome · 5 msgs / 10s
      </p>
    </div>
  );
}

export default ChatSection;
