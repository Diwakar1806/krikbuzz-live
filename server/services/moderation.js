const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODERATION_TIMEOUT_MS = 4000;

// Layer 1: targeted patterns covering slurs, severe abuse, explicit threats,
// sexual harassment, and spam/phishing without flagging cricket banter/idioms
// ("smashed", "destroyed", "killed it", "class", "pass", "shot", "banger", "hell yeah").
const FLOOD_PATTERN = /(.)\1{19,}/;
const LOCAL_BLOCK_PATTERNS = [
  // Severe profanity / explicit abusive insults
  /\b(?:motherf(?:ucker|ucking|uckers|cker)|m[o0]th[e3]rf[u*]ck(?:er|ing)?|cocksuck(?:er|ing)?|cunt|bitch(?:es)?|whore|slut|asshole|dickhead|bastard|bullshit)\b/,
  /\bf(?:u|[*@])ck\s+(?:you|u|off|your|him|her|them|this team|this ref|this umpire)\b/,
  /\bgo\s+fuck\s+yourself\b/,
  /\bfucking\s+(?:idiot|moron|loser|bastard|bitch|scum|trash|pig|dog)\b/,
  /\bsuck\s+(?:my|a)\s+(?:dick|cock)\b/,
  /\b(?:send|show)\s+(?:nudes|bob|vagina|boobs)\b/,
  // Direct harassment and insults (word-bounded to keep positive cricket idioms allowed)
  /\b(?:idiot(?:s|ic)?|moron(?:s|ic)?|loser(?:s)?|dumb\s*ass(?:es)?|stupid|shut\s*up|stfu|pathetic|clown(?:s)?|garbage(?:\s+player)?|imbecile(?:s)?|jackass(?:es)?|dipshit(?:s)?|douche(?:bag)?s?|scumbag(?:s)?|worthless)\b/,
  /\btrash\s+(?:player|team|batter|bowler|umpire|fan|person|guy)s?\b/,
  /\b(?:you|he|she|they)(?:'re|'s|\s+are|\s+is)\s+(?:total\s+|pure\s+|absolute\s+)?trash\b/,
  /\byou\s+suck\b/,
  // Slurs and hate speech
  /\b(?:nigg(?:er|a)s?|fagg(?:ot|ots)?|kike|chink|spic|wetback|paki|tranny|retard(?:ed)?)\b/,
  /\b(?:terrorist|subhuman)\s+(?:scum|dogs?|pigs?|vermin)\b/,
  /\b(?:death\s+to|gas\s+the|exterminate)\s+\w+/,
  // Direct threats of real-world harm or self-harm encouragement
  /\b(?:i(?:'?ll| will| am going to)|gonna|we(?:'?ll| will))\s+(?:kill|murder|stab|shoot|rape|lynch|hunt down)\s+(?:you|u|him|her|them|your|everyone)\b/,
  /\bkill\s+yourself\b/,
  /\bkys\b/,
  /\bdrink\s+bleach\b/,
  /\b(?:hope|wish)\s+(?:you|u)\s+(?:die|get cancer|get shot)\b/,
  // Obvious phishing / spam
  /\b(?:free\s+crypto|send\s+(?:btc|eth|usdt)|double\s+your\s+money|guaranteed\s+profit|whatsapp\s+me\s+for|telegram\s+@\w+)\b/,
  /\b(?:bit\.ly|tinyurl\.com|t\.me)\/\S+/,
];

function checkLocalFilter(text) {
  if (FLOOD_PATTERN.test(text)) {
    return {
      allowed: false,
      reason: 'Abusive or inappropriate language detected',
      source: 'fallback',
    };
  }

  // Collapse 4+ repeated letters to 2, fold common leetspeak digits/symbols, and
  // join spaced-out single-letter evasions ("i d i o t" -> "idiot", "s t f u" -> "stfu")
  const normalized = text.toLowerCase().replace(/([a-z])\1{3,}/g, '$1$1');
  const deleet = normalized
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's');
  const despaced = deleet.replace(/\b(?:[a-z]\s+){2,}[a-z]\b/g, (match) =>
    match.replace(/\s+/g, '')
  );
  const variants = [normalized, deleet, despaced];

  for (const pattern of LOCAL_BLOCK_PATTERNS) {
    if (variants.some((variant) => pattern.test(variant))) {
      return {
        allowed: false,
        reason: 'Abusive or inappropriate language detected',
        source: 'fallback',
      };
    }
  }

  return null;
}

function parseVerdictJson(rawContent) {
  if (typeof rawContent !== 'string') {
    return null;
  }
  const stripped = rawContent
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  const parsed = JSON.parse(stripped);
  if (typeof parsed?.allowed !== 'boolean') {
    return null;
  }
  return {
    allowed: parsed.allowed,
    reason: typeof parsed.reason === 'string' ? parsed.reason.trim() : '',
  };
}

/**
 * Two-layer chat moderation:
 * 1) Deterministic local pre-filter (works even when Groq is absent/rate-limited).
 * 2) Groq LLM classifier with strict timeout and fail-open fallback so chat never crashes.
 */
export async function moderateMessage(text) {
  const localBlock = checkLocalFilter(text);
  if (localBlock) {
    return localBlock;
  }

  const apiKey = process.env.GROQ_API_KEY?.trim();
  const model = process.env.GROQ_MODEL?.trim();

  // Skip remote call if key is missing/placeholder or model ID is not configured
  if (!apiKey || apiKey.toUpperCase().includes('YOUR_') || !model) {
    return { allowed: true, reason: '', source: 'fallback' };
  }

  try {
    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(MODERATION_TIMEOUT_MS),
      body: JSON.stringify({
        model,
        temperature: 0,
        max_completion_tokens: 512,
        reasoning_effort: 'low',
        reasoning_format: 'hidden',
        messages: [
          {
            role: 'system',
            content:
              'You moderate live cricket fan chat. Block hate speech, slurs, harassment, threats, explicit/NSFW abuse, or spam. Allow friendly team banter, excitement, criticism of gameplay, and cricket idioms ("killed that shot", "destroyed the bowling"). Respond with strict JSON only: {"allowed": boolean, "reason": "short phrase"}',
          },
          {
            role: 'user',
            content: text,
          },
        ],
      }),
    });

    if (!response.ok) {
      console.warn(`Moderation fallback: Groq HTTP ${response.status}`);
      return { allowed: true, reason: '', source: 'fallback' };
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    // Treat empty or whitespace-only content (e.g. reasoning budget exhausted) as inconclusive
    if (typeof content !== 'string' || !content.trim()) {
      console.warn('Moderation fallback: empty/whitespace content from Groq');
      return { allowed: true, reason: '', source: 'fallback' };
    }
    const verdict = parseVerdictJson(content);

    if (!verdict) {
      console.warn('Moderation fallback: invalid JSON from Groq');
      return { allowed: true, reason: '', source: 'fallback' };
    }

    return {
      allowed: verdict.allowed,
      reason: verdict.allowed ? '' : verdict.reason || 'Blocked by moderation',
      source: 'groq',
    };
  } catch (err) {
    // Gracefully fail open on timeout, network error, or 429 after Layer 1 pre-filter passed
    console.warn(`Moderation fallback: ${err.message}`);
    return { allowed: true, reason: '', source: 'fallback' };
  }
}
