import { normalizeMatchText, parseInlineBold } from '../../lib/format';

interface FormattedAnswerProps {
  text: string;
  lightSurface?: boolean;
}

function renderBoldSegments(line: string, lightSurface: boolean) {
  return parseInlineBold(line).map((segment, idx) =>
    segment.bold ? (
      <strong
        key={idx}
        className={`font-semibold ${lightSurface ? 'text-slate-950' : 'text-white'}`}
      >
        {segment.text}
      </strong>
    ) : (
      <span key={idx}>{segment.text}</span>
    )
  );
}

/**
 * Safely renders LLM replies without dangerouslySetInnerHTML:
 * normalizes GPT-OSS narrow/non-breaking spaces, turns simple "- " / "* " lines
 * into bullets, and converts **bold** spans into real <strong> elements.
 */
export function FormattedAnswer({
  text,
  lightSurface = false,
}: FormattedAnswerProps) {
  const normalized = normalizeMatchText(text);
  const rawLines = normalized.split(/\r?\n/);

  const blocks: Array<{ type: 'paragraph' | 'bullet'; content: string }> = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/);
    if (bulletMatch) {
      blocks.push({ type: 'bullet', content: bulletMatch[1] });
    } else {
      blocks.push({ type: 'paragraph', content: trimmed });
    }
  }

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div
      className={`flex flex-col gap-1.5 text-sm leading-relaxed ${
        lightSurface ? 'text-slate-800' : 'text-slate-200'
      }`}
    >
      {blocks.map((block, idx) =>
        block.type === 'bullet' ? (
          <div key={idx} className="flex items-start gap-2 pl-1">
            <span
              aria-hidden="true"
              className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${
                lightSurface ? 'bg-violet-700' : 'bg-neon-violet-bright'
              }`}
            />
            <p className="min-w-0 flex-1">
              {renderBoldSegments(block.content, lightSurface)}
            </p>
          </div>
        ) : (
          <p key={idx} className="break-words">
            {renderBoldSegments(block.content, lightSurface)}
          </p>
        )
      )}
    </div>
  );
}
