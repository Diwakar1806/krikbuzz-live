import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertCircle,
  Clock,
  Loader2,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useCooldownTimer } from '../../hooks/useCooldownTimer';
import { useAskMatchMutation } from '../../hooks/useCricketQueries';
import { ApiError } from '../../lib/api';
import type { MatchSummary } from '../../types/cricket';
import { getBroadcastTheme } from '../../utils/broadcastTheme';
import { ShinyText } from '../ui/ShinyText';
import { AskMessageBubble, type AskEntry } from './AskMessageBubble';

interface AskSectionProps {
  matchId: string;
  match: MatchSummary | null;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike | undefined;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const QUESTION_MAX_LENGTH = 400;
const MAX_ENTRIES = 20;
const REFUSAL_REGEX = /don't have that information/i;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

export function AskSection({ matchId, match }: AskSectionProps) {
  const askMutation = useAskMatchMutation(matchId);
  const { secondsLeft, isCoolingDown, startCooldown } = useCooldownTimer();

  const [trackedMatchId, setTrackedMatchId] = useState(matchId);
  const [entries, setEntries] = useState<AskEntry[]>([]);
  const [question, setQuestion] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const threadRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const submitQuestionRef = useRef<
    (rawQuestion: string, retryEntryId?: string) => Promise<void>
  >(async () => {});

  const voiceSupported = getSpeechRecognitionCtor() !== null;

  // Reset Q&A history cleanly when switching between matches
  if (trackedMatchId !== matchId) {
    setTrackedMatchId(matchId);
    setEntries([]);
    setQuestion('');
    setIsListening(false);
    setVoiceError(null);
  }

  const activeInnings = match
    ? match.innings[Math.max(0, match.currentInnings - 1)]
    : null;

  const starterChips = useMemo(() => {
    const isChase = match?.currentInnings === 2 && match?.target !== null;
    return [
      {
        text: 'What is the current score, overs, and run rate?',
        badge: undefined,
      },
      { text: 'Who is the top scorer right now?', badge: undefined },
      { text: 'Who has taken the most wickets?', badge: undefined },
      {
        text: isChase
          ? 'How many runs are needed to win and what is the required run rate?'
          : 'Summarize the innings score and extras so far.',
        badge: undefined,
      },
      {
        text: 'What is the weather at the stadium?',
        badge: 'Refusal test',
      },
    ];
  }, [match?.currentInnings, match?.target]);

  const scrollThreadToBottom = useCallback(() => {
    const el = threadRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, []);

  useEffect(() => {
    if (entries.length > 0) {
      scrollThreadToBottom();
    }
  }, [entries, scrollThreadToBottom]);

  const submitQuestion = useCallback(
    async (rawQuestion: string, retryEntryId?: string) => {
      const cleaned = rawQuestion.trim();
      if (
        !cleaned ||
        cleaned.length > QUESTION_MAX_LENGTH ||
        askMutation.isPending ||
        isCoolingDown
      ) {
        return;
      }

      const entryId =
        retryEntryId ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      if (retryEntryId) {
        // Retry in place so the existing failed bubble updates cleanly instead of duplicating
        setEntries((prev) =>
          prev.map((item) =>
            item.id === retryEntryId
              ? { ...item, isLoading: true, error: undefined }
              : item
          )
        );
      } else {
        const pendingEntry: AskEntry = {
          id: entryId,
          question: cleaned,
          isLoading: true,
          createdAt: new Date().toISOString(),
        };
        setEntries((prev) => [...prev, pendingEntry].slice(-MAX_ENTRIES));
        setQuestion('');
      }

      try {
        const res = await askMutation.mutateAsync(cleaned);
        const isRefusal = REFUSAL_REGEX.test(res.answer);
        setEntries((prev) =>
          prev.map((item) =>
            item.id === entryId
              ? {
                  ...item,
                  isLoading: false,
                  answer: res.answer,
                  source: res.source,
                  grounded: res.grounded,
                  isRefusal,
                }
              : item
          )
        );
      } catch (err) {
        if (err instanceof ApiError && err.status === 429) {
          startCooldown(err.retryAfterSec ?? 60);
        }
        const message =
          err instanceof ApiError
            ? err.error
            : err instanceof Error
              ? err.message
              : 'Failed to answer question. Please try again.';
        setEntries((prev) =>
          prev.map((item) =>
            item.id === entryId
              ? { ...item, isLoading: false, error: message }
              : item
          )
        );
      }
    },
    [askMutation, isCoolingDown, startCooldown]
  );

  useEffect(() => {
    submitQuestionRef.current = submitQuestion;
  }, [submitQuestion]);

  useEffect(
    () => () => {
      const active = recognitionRef.current;
      if (active) {
        active.onstart = null;
        active.onresult = null;
        active.onerror = null;
        active.onend = null;
        try {
          active.abort();
        } catch {
          // Ignore teardown errors if recognition already stopped
        }
        recognitionRef.current = null;
      }
    },
    [matchId]
  );

  const stopVoiceCapture = useCallback(() => {
    const active = recognitionRef.current;
    if (!active) {
      setIsListening(false);
      return;
    }
    try {
      active.stop();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
    }
  }, []);

  const toggleVoiceCapture = useCallback(() => {
    if (isListening) {
      stopVoiceCapture();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor || askMutation.isPending || isCoolingDown) {
      return;
    }

    setVoiceError(null);
    const recognition = new Ctor();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      let combinedTranscript = '';
      let hasFinalResult = false;
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        const phrase = result?.[0]?.transcript ?? '';
        if (phrase) {
          combinedTranscript += phrase;
        }
        if (result?.isFinal) {
          hasFinalResult = true;
        }
      }

      const clipped = combinedTranscript.slice(0, QUESTION_MAX_LENGTH);
      setQuestion(clipped);

      if (hasFinalResult && clipped.trim().length > 0) {
        setVoiceError(null);
        void submitQuestionRef.current(clipped.trim());
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'aborted') {
        return;
      }
      if (
        event.error === 'not-allowed' ||
        event.error === 'service-not-allowed'
      ) {
        setVoiceError(
          'Microphone access was denied. Enable mic permission in your browser to ask by voice.'
        );
      } else if (event.error === 'no-speech') {
        setVoiceError('No speech detected. Tap the mic and ask your question.');
      } else {
        setVoiceError(
          'Voice recognition could not complete. Please type your question or try again.'
        );
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
      setIsListening(false);
    };

    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setVoiceError('Could not start voice input right now. Please try again.');
    }
  }, [askMutation.isPending, isCoolingDown, isListening, stopVoiceCapture]);

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitQuestion(question);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void submitQuestion(question);
    }
  };

  const trimmed = question.trim();
  const nearLimit = question.length >= Math.floor(QUESTION_MAX_LENGTH * 0.85);
  const canSubmit =
    trimmed.length >= 1 &&
    question.length <= QUESTION_MAX_LENGTH &&
    !askMutation.isPending &&
    !isCoolingDown;
  const theme = getBroadcastTheme(match?.format, match?.ballType);

  return (
    <div className="flex flex-col gap-3">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight sm:text-xl">
            <ShinyText text="ASK THE MATCH" tone="violet" />
          </h2>
          <p className="text-xs text-slate-400">
            Answers grounded strictly in live match data
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full border border-neon-violet/35 bg-neon-violet/12 px-2.5 py-1 font-mono text-[11px] font-semibold text-neon-violet-bright tabular-nums-strict">
            {activeInnings
              ? `Inn ${match?.currentInnings ?? 1} · ${activeInnings.runs}/${activeInnings.wickets}`
              : 'Live'}
          </span>

          {entries.length > 0 && (
            <button
              type="button"
              onClick={() => setEntries([])}
              aria-label="Clear Q&A thread"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-stadium-border bg-stadium-card/80 px-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-neon-crimson/45 hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Starter Question Chips */}
      <div
        className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible"
        aria-label="Suggested match questions"
      >
        {starterChips.map((chip) => (
          <button
            key={chip.text}
            type="button"
            disabled={askMutation.isPending || isCoolingDown}
            onClick={() => void submitQuestion(chip.text)}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              chip.badge
                ? 'border-neon-amber/35 bg-neon-amber/10 text-amber-100 hover:border-neon-gold/60 hover:bg-neon-amber/18'
                : 'border-neon-violet/30 bg-stadium-card/80 text-slate-200 hover:border-neon-violet-bright/60 hover:bg-neon-violet/15 hover:text-white'
            }`}
          >
            <span>{chip.text}</span>
            {chip.badge && (
              <span className="rounded bg-neon-amber/25 px-1.5 py-0.5 font-mono text-[9px] font-bold text-neon-gold uppercase">
                {chip.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Thread Window */}
      <div
        ref={threadRef}
        role="log"
        aria-live="polite"
        aria-label="Ask the match conversation"
        className={`${theme.rects.ask} h-[46vh] max-h-[500px] min-h-[280px] overflow-y-auto rounded-2xl p-3.5 sm:h-[52vh] sm:p-4`}
      >
        {entries.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-4 text-center">
            <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white/85 text-violet-800 ring-1 ring-violet-500/40 shadow-xs">
              <ShieldCheck className="h-7 w-7" aria-hidden="true" />
            </div>
            <h3 className="flex items-center gap-1.5 font-display text-base font-bold text-slate-950">
              <Sparkles
                className="h-4 w-4 text-violet-700"
                aria-hidden="true"
              />
              Zero-Hallucination Match Analyst
            </h3>
            <p className="mt-1.5 max-w-md text-xs font-medium leading-relaxed text-slate-700">
              Ask about scores, batters, bowlers, overs, or chase math —
              out-of-scope guesses like weather, umpires, or career stats are
              honestly refused.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {entries.map((entry) => (
              <AskMessageBubble
                key={entry.id}
                entry={entry}
                onRetry={(id, q) => void submitQuestion(q, id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Voice Listening / Error Status */}
      {isListening && (
        <div
          role="status"
          aria-live="polite"
          className="kb-rect-lavender flex items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-xs font-bold text-violet-950"
        >
          <span className="inline-flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-600"
              aria-hidden="true"
            />
            Listening... speak your match question clearly
          </span>
          <button
            type="button"
            onClick={stopVoiceCapture}
            className="inline-flex min-h-[40px] items-center rounded-lg bg-violet-700 px-3 text-[11px] font-semibold text-white hover:bg-violet-800"
          >
            Stop
          </button>
        </div>
      )}

      {voiceError && (
        <div
          role="alert"
          className="kb-rect-rose flex items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-rose-950"
        >
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle
              className="h-4 w-4 shrink-0 text-rose-700"
              aria-hidden="true"
            />
            <span>{voiceError}</span>
          </span>
          <button
            type="button"
            onClick={() => setVoiceError(null)}
            className="inline-flex min-h-[40px] shrink-0 items-center px-2 text-[11px] font-bold text-rose-800 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Rate Limit Banner (429) */}
      {isCoolingDown && (
        <div
          role="status"
          aria-live="polite"
          className="kb-rect-sun flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-amber-950"
        >
          <Clock
            className="h-4 w-4 shrink-0 text-amber-800"
            aria-hidden="true"
          />
          <span className="tabular-nums-strict">
            Question limit reached — try again in <strong>{secondsLeft}s</strong>
          </span>
        </div>
      )}

      {/* Composer Form */}
      <form
        onSubmit={handleFormSubmit}
        className="kb-rect-ivory flex items-end gap-2 rounded-2xl p-3"
      >
        <div className="relative min-w-0 flex-1">
          <textarea
            rows={1}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about top scorer, over 5, wickets, or chase equation…"
            aria-label="Ask a question about the match"
            maxLength={QUESTION_MAX_LENGTH}
            disabled={askMutation.isPending}
            className="max-h-28 min-h-[44px] w-full resize-none rounded-xl border border-slate-900/20 bg-white py-2.5 pr-16 pl-3.5 text-sm text-slate-950 placeholder-slate-500 transition-colors focus:border-violet-700 focus:outline-none disabled:opacity-60"
          />
          <span
            aria-live="off"
            className={`pointer-events-none absolute right-3 bottom-2.5 font-mono text-[10px] font-semibold tabular-nums-strict ${
              question.length >= QUESTION_MAX_LENGTH
                ? 'font-bold text-rose-700'
                : nearLimit
                  ? 'text-amber-700'
                  : 'text-slate-500'
            }`}
          >
            {question.length}/{QUESTION_MAX_LENGTH}
          </span>
        </div>

        {voiceSupported && (
          <button
            type="button"
            onClick={toggleVoiceCapture}
            disabled={!isListening && (askMutation.isPending || isCoolingDown)}
            aria-label={isListening ? 'Stop voice input' : 'Ask by voice'}
            aria-pressed={isListening}
            title={isListening ? 'Stop listening' : 'Ask by voice'}
            className={`inline-flex h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border px-3 shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
              isListening
                ? 'border-rose-700 bg-rose-700 text-white hover:bg-rose-800'
                : 'border-violet-700/35 bg-white text-violet-800 hover:bg-violet-50'
            }`}
          >
            {isListening ? (
              <MicOff className="h-4.5 w-4.5" aria-hidden="true" />
            ) : (
              <Mic className="h-4.5 w-4.5" aria-hidden="true" />
            )}
          </button>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          aria-label="Submit question"
          className="inline-flex h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-violet-700 px-3.5 text-white shadow-sm transition-colors hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {askMutation.isPending ? (
            <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4.5 w-4.5" aria-hidden="true" />
          )}
        </button>
      </form>

      <p className="text-center text-[11px] text-slate-400">
        12 questions / min · Powered by Groq with deterministic stats fallback
      </p>
    </div>
  );
}

export default AskSection;
