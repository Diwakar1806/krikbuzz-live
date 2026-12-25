import { memo } from 'react';
import { Shield } from 'lucide-react';
import { formatClockTime } from '../../lib/format';
import type { ChatMessage } from '../../types/cricket';

interface ChatMessageItemProps {
  message: ChatMessage;
  isOwn: boolean;
  isGroupedWithPrev?: boolean;
  compact?: boolean;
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
  compact = false,
}: ChatMessageItemProps) {
  const avatarStyle = getAvatarStyle(message.userId || message.userName);
  const isAdmin = message.userRole === 'admin';
  // Keep follow-up grouped bubbles flush with the first bubble beside the avatar
  const sideOffset = isOwn
    ? compact
      ? 'mr-7'
      : 'mr-8'
    : compact
      ? 'ml-7'
      : 'ml-8';

  return (
    <div
      className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} ${
        isGroupedWithPrev
          ? compact
            ? 'mt-0.5'
            : 'mt-1'
          : compact
            ? 'mt-2 first:mt-0'
            : 'mt-3 first:mt-0'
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
            className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-display font-bold ${
              compact ? 'h-5 w-5 text-[9px]' : 'h-6 w-6 text-[10px]'
            } ${avatarStyle}`}
          >
            {getInitials(message.userName)}
          </span>

          <div
            className={`flex flex-wrap items-center gap-1.5 ${
              isOwn ? 'justify-end' : 'justify-start'
            }`}
          >
            <span
              className={`truncate font-bold text-slate-950 ${
                compact ? 'max-w-32 text-[11px]' : 'max-w-36 text-xs'
              }`}
            >
              {message.userName}
            </span>

            {isAdmin && (
              <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-950 uppercase ring-1 ring-amber-600/45">
                <Shield className="h-2.5 w-2.5" aria-hidden="true" />
                ADMIN
              </span>
            )}

            {isOwn && (
              <span className="rounded bg-blue-700 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                You
              </span>
            )}

            <span className="font-mono text-[10px] font-medium text-slate-600 tabular-nums-strict">
              {formatClockTime(message.createdAt)}
            </span>
          </div>
        </div>
      )}

      <div
        className={`rounded-2xl border shadow-xs ${sideOffset} ${
          compact
            ? 'max-w-[86%] px-2.5 py-1.5'
            : 'max-w-[85%] px-3.5 py-2 sm:max-w-[78%]'
        } ${
          isOwn
            ? 'rounded-tr-md border-sky-500 bg-sky-200/95 text-slate-950'
            : 'rounded-tl-md border-slate-900/15 bg-white/90 text-slate-950'
        }`}
      >
        <p
          className={`whitespace-pre-wrap break-words ${
            compact ? 'text-[13px] leading-snug' : 'text-sm leading-relaxed'
          }`}
        >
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
    prev.isGroupedWithPrev === next.isGroupedWithPrev &&
    prev.compact === next.compact
);
