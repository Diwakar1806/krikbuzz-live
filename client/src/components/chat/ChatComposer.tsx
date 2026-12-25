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
import { useAuth } from '../../context/useAuth';
import { useCooldownTimer } from '../../hooks/useCooldownTimer';
import { useSendChatMutation } from '../../hooks/useCricketQueries';
import { ApiError } from '../../lib/api';

interface ChatComposerProps {
  matchId: string;
  maxLength?: number;
  onMessageSent?: () => void;
  compact?: boolean;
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
  compact = false,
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
      <div
        className={
          compact
            ? 'flex flex-col gap-2.5'
            : 'kb-rect-ivory flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4'
        }
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-white/85 text-blue-800 ring-1 ring-sky-600/35 ${
              compact ? 'h-8 w-8' : 'h-10 w-10'
            }`}
          >
            <LockKeyhole
              className={compact ? 'h-4 w-4' : 'h-4.5 w-4.5'}
              aria-hidden="true"
            />
          </span>
          <div className="min-w-0">
            <p
              className={`font-bold text-slate-950 ${
                compact ? 'text-xs' : 'text-sm'
              }`}
            >
              Sign in to join the live fan chat
            </p>
            <p className="text-[11px] font-medium text-slate-700">
              AI-moderated banter with real-time updates
            </p>
          </div>
        </div>

        <div
          className={
            compact ? 'grid grid-cols-2 gap-2' : 'flex flex-wrap items-center gap-2'
          }
        >
          <button
            type="button"
            onClick={() =>
              openAuthModal(
                'login',
                'Sign in to chat in the live AI-moderated fan lounge.'
              )
            }
            className={`${
              compact ? 'min-h-[36px] px-3' : 'min-h-[40px] px-4'
            } rounded-xl bg-slate-950 text-xs font-bold text-white transition-colors hover:bg-slate-800`}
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
            className={`${
              compact ? 'min-h-[36px] px-3' : 'min-h-[40px] px-3.5'
            } rounded-xl border border-slate-900/20 bg-white text-xs font-semibold text-slate-900 transition-colors hover:border-blue-600 hover:bg-sky-50`}
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        compact
          ? 'flex flex-col gap-2'
          : 'kb-rect-ivory flex flex-col gap-2.5 rounded-2xl p-3 sm:p-3.5'
      }
    >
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
            className={`${
              compact
                ? 'min-h-[28px] px-2.5 text-[10px]'
                : 'min-h-[32px] px-3 text-[11px]'
            } shrink-0 rounded-full border border-slate-900/15 bg-white/85 font-semibold text-slate-800 transition-colors hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-950`}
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
          className="flex items-center gap-2 rounded-xl border border-amber-700/45 bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-950"
        >
          <Clock
            className="h-4 w-4 shrink-0 text-amber-800"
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
              ? 'border-rose-700/55 bg-rose-100 text-rose-950'
              : 'border-rose-600/45 bg-rose-50 text-rose-950'
          }`}
        >
          {notice.kind === 'moderation' ? (
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
              aria-hidden="true"
            />
          ) : (
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
              aria-hidden="true"
            />
          )}
          <div className="min-w-0">
            <p className="font-bold text-rose-950">{notice.title}</p>
            <p className="text-[11px] font-medium text-rose-900">
              {notice.detail}
            </p>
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
            placeholder={
              compact
                ? 'Chat live… (Enter to send)'
                : 'Share a live reaction… (Enter to send)'
            }
            aria-label="Chat message"
            maxLength={maxLength}
            disabled={sendMutation.isPending}
            className={`w-full resize-none rounded-xl border border-slate-900/20 bg-white text-slate-950 placeholder-slate-500 transition-colors focus:border-blue-700 focus:outline-none disabled:opacity-60 ${
              compact
                ? 'max-h-24 min-h-[40px] py-2 pr-14 pl-3 text-[13px]'
                : 'max-h-28 min-h-[44px] py-2.5 pr-16 pl-3.5 text-sm'
            }`}
          />
          <span
            aria-live="off"
            className={`pointer-events-none absolute right-2.5 font-mono text-[10px] font-semibold tabular-nums-strict ${
              compact ? 'bottom-2' : 'right-3 bottom-2.5'
            } ${
              text.length >= maxLength
                ? 'font-bold text-rose-700'
                : nearLimit
                  ? 'text-amber-700'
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
          className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-slate-950 text-white shadow-sm transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45 ${
            compact
              ? 'h-[40px] min-w-[40px] px-2.5'
              : 'h-[44px] min-w-[44px] px-3.5'
          }`}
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
