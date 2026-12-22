import {
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertTriangle,
  Clock,
  Loader2,
  LockKeyhole,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCooldownTimer } from '../../hooks/useCooldownTimer';
import { useSendChatMutation } from '../../hooks/useCricketQueries';
import { ApiError } from '../../lib/api';

interface ChatComposerProps {
  matchId: string;
  maxLength?: number;
  onMessageSent?: () => void;
}

interface ChatNotice {
  kind: 'moderation' | 'error';
  title: string;
  detail: string;
}

const QUICK_CHEERS = [
  'What a shot!',
  'Big over coming',
  'Need a wicket!',
  'Great bowling',
  'Destroyed that bowling',
];

export function ChatComposer({
  matchId,
  maxLength = 300,
  onMessageSent,
}: ChatComposerProps) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const sendMutation = useSendChatMutation(matchId);
  const { secondsLeft, isCoolingDown, startCooldown } = useCooldownTimer();

  const [text, setText] = useState('');
  const [notice, setNotice] = useState<ChatNotice | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const trimmed = text.trim();
  const overLimit = text.length > maxLength;
  const nearLimit = text.length >= Math.floor(maxLength * 0.85);
  const canSend =
    trimmed.length >= 1 &&
    !overLimit &&
    !sendMutation.isPending &&
    !isCoolingDown;

  const submitMessage = async () => {
    if (!canSend) return;

    setNotice(null);
    try {
      await sendMutation.mutateAsync(trimmed);
      setText('');
      onMessageSent?.();
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        // Keep the user's draft intact so they can revise and resend easily
        setNotice({
          kind: 'moderation',
          title: 'Message blocked by moderation',
          detail: err.reason || err.error,
        });
      } else if (err instanceof ApiError && err.status === 429) {
        startCooldown(err.retryAfterSec ?? 10);
      } else if (err instanceof ApiError) {
        setNotice({
          kind: 'error',
          title: 'Could not send message',
          detail: err.error,
        });
      } else if (err instanceof Error) {
        setNotice({
          kind: 'error',
          title: 'Could not send message',
          detail: err.message,
        });
      } else {
        setNotice({
          kind: 'error',
          title: 'Could not send message',
          detail: 'Please try again in a moment.',
        });
      }
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitMessage();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void submitMessage();
    }
  };

  const handleCheerClick = (cheer: string) => {
    setText(cheer);
    setNotice(null);
    textareaRef.current?.focus();
  };

  if (!isAuthenticated) {
    return (
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neon-sky/15 text-neon-sky-bright ring-1 ring-neon-sky/35">
            <LockKeyhole className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">
              Sign in to join the live fan chat
            </p>
            <p className="text-xs text-slate-400">
              AI-moderated banter with real-time updates
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              openAuthModal(
                'login',
                'Sign in to chat in the live AI-moderated fan lounge.'
              )
            }
            className="min-h-[40px] rounded-xl bg-gradient-to-r from-neon-sky to-neon-emerald px-4 text-xs font-bold text-stadium-deep transition-opacity hover:opacity-90"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() =>
              openAuthModal(
                'signup',
                'Create a fan account to join the live chat.'
              )
            }
            className="min-h-[40px] rounded-xl border border-stadium-border bg-stadium-deep/70 px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:border-neon-sky/45 hover:text-white"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card flex flex-col gap-2.5 rounded-2xl p-3 sm:p-3.5">
      {/* Quick Cheer Chips (populate input only to prevent accidental 429 bursts) */}
      <div
        className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
        aria-label="Quick cheer suggestions"
      >
        {QUICK_CHEERS.map((cheer) => (
          <button
            key={cheer}
            type="button"
            onClick={() => handleCheerClick(cheer)}
            className="min-h-[32px] shrink-0 rounded-full border border-stadium-border bg-stadium-deep/70 px-3 text-[11px] font-medium text-slate-300 transition-colors hover:border-neon-emerald/45 hover:bg-neon-emerald/12 hover:text-white"
          >
            {cheer}
          </button>
        ))}
      </div>

      {/* Cooldown Banner (429) */}
      {isCoolingDown && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-neon-amber/45 bg-neon-amber/14 px-3 py-2 text-xs font-medium text-amber-100"
        >
          <Clock
            className="h-4 w-4 shrink-0 text-neon-gold"
            aria-hidden="true"
          />
          <span className="tabular-nums-strict">
            Rate limit reached — send again in <strong>{secondsLeft}s</strong>
          </span>
        </div>
      )}

      {/* Moderation Block (422) or Other Error */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
            notice.kind === 'moderation'
              ? 'border-neon-crimson/55 bg-neon-crimson/16 text-rose-100'
              : 'border-neon-crimson/40 bg-neon-crimson/12 text-rose-100'
          }`}
        >
          {notice.kind === 'moderation' ? (
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-neon-crimson"
              aria-hidden="true"
            />
          ) : (
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-neon-crimson"
              aria-hidden="true"
            />
          )}
          <div className="min-w-0">
            <p className="font-bold text-white">{notice.title}</p>
            <p className="text-[11px] text-rose-100/90">{notice.detail}</p>
          </div>
        </div>
      )}

      {/* Input Form */}
      <form onSubmit={handleFormSubmit} className="flex items-end gap-2">
        <div className="relative min-w-0 flex-1">
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              if (notice) setNotice(null);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Share a live reaction… (Enter to send)"
            aria-label="Chat message"
            maxLength={maxLength}
            disabled={sendMutation.isPending}
            className="max-h-28 min-h-[44px] w-full resize-none rounded-xl border border-stadium-border bg-stadium-deep/85 py-2.5 pr-16 pl-3.5 text-sm text-white placeholder-slate-500 transition-colors focus:border-neon-sky-bright disabled:opacity-60"
          />
          <span
            aria-live="off"
            className={`pointer-events-none absolute right-3 bottom-2.5 font-mono text-[10px] tabular-nums-strict ${
              text.length >= maxLength
                ? 'font-bold text-neon-crimson'
                : nearLimit
                  ? 'text-neon-gold'
                  : 'text-slate-500'
            }`}
          >
            {text.length}/{maxLength}
          </span>
        </div>

        <button
          type="submit"
          disabled={!canSend}
          aria-label="Send chat message"
          className="inline-flex h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-neon-sky to-neon-emerald px-3.5 text-stadium-deep shadow-sm transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {sendMutation.isPending ? (
            <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4.5 w-4.5" aria-hidden="true" />
          )}
        </button>
      </form>
    </div>
  );
}
