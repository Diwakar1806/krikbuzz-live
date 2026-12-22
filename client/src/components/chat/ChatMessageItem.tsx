import { memo } from 'react';
import { Shield } from 'lucide-react';
import { formatClockTime } from '../../lib/format';
import type { ChatMessage } from '../../types/cricket';

interface ChatMessageItemProps {
  message: ChatMessage;
  isOwn: boolean;
  isGroupedWithPrev?: boolean;
}

const AVATAR_STYLES = [
  'from-neon-sky to-blue-600 text-stadium-deep',
  'from-neon-emerald to-teal-500 text-stadium-deep',
  'from-neon-amber to-orange-500 text-stadium-deep',
  'from-neon-violet to-purple-500 text-white',
  'from-neon-crimson to-pink-500 text-white',
];

function getAvatarStyle(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_STYLES[Math.abs(hash) % AVATAR_STYLES.length];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || 'F';
}

function ChatMessageItemInner({
  message,
  isOwn,
  isGroupedWithPrev = false,
}: ChatMessageItemProps) {
  const avatarStyle = getAvatarStyle(message.userId || message.userName);
  const isAdmin = message.userRole === 'admin';

  return (
    <div
      className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} ${
        isGroupedWithPrev ? 'mt-1' : 'mt-3 first:mt-0'
      }`}
    >
      {/* Header row renders once per sender burst (within 2 minutes) */}
      {!isGroupedWithPrev && (
        <div
          className={`mb-1 flex items-center gap-2 ${
            isOwn ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          <span
            aria-hidden="true"
            className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-display text-[10px] font-bold ${avatarStyle}`}
          >
            {getInitials(message.userName)}
          </span>

          <div
            className={`flex flex-wrap items-center gap-1.5 ${
              isOwn ? 'justify-end' : 'justify-start'
            }`}
          >
            <span className="max-w-36 truncate text-xs font-semibold text-slate-200">
              {message.userName}
            </span>

            {isAdmin && (
              <span className="inline-flex items-center gap-0.5 rounded bg-neon-amber/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-neon-gold uppercase ring-1 ring-neon-amber/35">
                <Shield className="h-2.5 w-2.5" aria-hidden="true" />
                ADMIN
              </span>
            )}

            {isOwn && (
              <span className="rounded bg-neon-sky/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-neon-sky-bright">
                You
              </span>
            )}

            <span className="font-mono text-[10px] text-slate-500 tabular-nums-strict">
              {formatClockTime(message.createdAt)}
            </span>
          </div>
        </div>
      )}

      <div
        className={`max-w-[85%] rounded-2xl border px-3.5 py-2 sm:max-w-[78%] ${
          isOwn
            ? 'rounded-tr-md border-neon-sky/40 bg-neon-sky/16 text-slate-50'
            : 'rounded-tl-md border-stadium-border bg-stadium-elevated/80 text-slate-100'
        } ${isGroupedWithPrev ? '' : isOwn ? 'mr-8' : 'ml-8'}`}
      >
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
          {message.text}
        </p>
      </div>
    </div>
  );
}

export const ChatMessageItem = memo(
  ChatMessageItemInner,
  (prev, next) =>
    prev.message.id === next.message.id &&
    prev.isOwn === next.isOwn &&
    prev.isGroupedWithPrev === next.isGroupedWithPrev
);
