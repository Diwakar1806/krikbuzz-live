/**
 * Convert legal deliveries to cricket over notation (legal balls ONLY).
 * Examples: 0 -> "0.0", 5 -> "0.5", 6 -> "1.0", 7 -> "1.1"
 */
export function formatOvers(legalBalls) {
  const safeBalls = Math.max(0, Math.floor(legalBalls || 0));
  const completedOvers = Math.floor(safeBalls / 6);
  const ballsInCurrentOver = safeBalls % 6;
  return `${completedOvers}.${ballsInCurrentOver}`;
}

/**
 * Compute run rate rounded to 2 decimal places; returns 0 before any legal ball.
 */
export function calcRunRate(runs, legalBalls) {
  if (!legalBalls || legalBalls <= 0) {
    return 0;
  }
  return Number((runs / (legalBalls / 6)).toFixed(2));
}

/**
 * Compute innings totals strictly from an array of ball documents.
 * Wides and no-balls contribute runs/extras but do NOT count toward legalBalls.
 */
export function computeInningsScore(balls = []) {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let wides = 0;
  let noballs = 0;

  for (const ball of balls) {
    const isWide = ball.extraType === 'wide';
    const isNoBall = ball.extraType === 'noball';
    const isLegal = ball.isLegal !== undefined ? Boolean(ball.isLegal) : !isWide && !isNoBall;

    runs += Number(ball.runs || 0);
    if (ball.isWicket) {
      wickets += 1;
    }
    if (isLegal) {
      legalBalls += 1;
    }
    if (isWide) {
      wides += Number(ball.extraRuns ?? 1);
    } else if (isNoBall) {
      noballs += Number(ball.extraRuns ?? 1);
    }
  }

  return {
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: calcRunRate(runs, legalBalls),
    extras: {
      wides,
      noballs,
      total: wides + noballs,
    },
  };
}

/**
 * Convert a Mongoose Ball document (or lean object) into a clean JSON-safe payload.
 */
export function serializeBall(ballDoc) {
  const timestamp =
    ballDoc.timestamp instanceof Date
      ? ballDoc.timestamp.toISOString()
      : ballDoc.timestamp
        ? new Date(ballDoc.timestamp).toISOString()
        : new Date().toISOString();

  return {
    matchId: ballDoc.matchId,
    cycle: ballDoc.cycle,
    seq: ballDoc.seq,
    innings: ballDoc.innings,
    over: ballDoc.over,
    ballInOver: ballDoc.ballInOver,
    overLabel: ballDoc.overLabel,
    batter: ballDoc.batter,
    nonStriker: ballDoc.nonStriker,
    bowler: ballDoc.bowler,
    runsOffBat: ballDoc.runsOffBat,
    extraRuns: ballDoc.extraRuns,
    extraType: ballDoc.extraType,
    runs: ballDoc.runs,
    isLegal: ballDoc.isLegal,
    isWicket: ballDoc.isWicket,
    dismissalType: ballDoc.dismissalType ?? null,
    description: ballDoc.description || '',
    commentary: ballDoc.commentary || '',
    commentarySource: ballDoc.commentarySource ?? null,
    scoreAfter: {
      runs: ballDoc.scoreAfter?.runs ?? 0,
      wickets: ballDoc.scoreAfter?.wickets ?? 0,
      legalBalls: ballDoc.scoreAfter?.legalBalls ?? 0,
      overs: ballDoc.scoreAfter?.overs ?? '0.0',
      runRate: ballDoc.scoreAfter?.runRate ?? 0,
    },
    overCompleted: Boolean(ballDoc.overCompleted),
    inningsCompleted: Boolean(ballDoc.inningsCompleted),
    matchCompleted: Boolean(ballDoc.matchCompleted),
    timestamp,
  };
}

const VALID_BALL_TYPES = new Set(['red', 'white', 'pink']);
const DEFAULT_DRS_MAX_REVIEWS = 2;

export function serializeInningsSummary(entry) {
  const generatedAt =
    entry?.generatedAt instanceof Date
      ? entry.generatedAt.toISOString()
      : entry?.generatedAt
        ? new Date(entry.generatedAt).toISOString()
        : new Date().toISOString();

  return {
    innings: entry?.innings === 2 ? 2 : 1,
    teamName: typeof entry?.teamName === 'string' ? entry.teamName : '',
    scoreSummary: typeof entry?.scoreSummary === 'string' ? entry.scoreSummary : '',
    highlights: Array.isArray(entry?.highlights)
      ? entry.highlights.map((line) => String(line))
      : [],
    source: entry?.source === 'groq' ? 'groq' : 'local',
    generatedAt,
  };
}

function serializeDrsReview(review) {
  const createdAt =
    review.createdAt instanceof Date
      ? review.createdAt.toISOString()
      : review.createdAt
        ? new Date(review.createdAt).toISOString()
        : new Date().toISOString();

  return {
    reviewNumber: review.reviewNumber,
    innings: review.innings,
    over: review.over,
    ballInOver: review.ballInOver,
    overLabel: review.overLabel,
    seq: review.seq,
    batter: review.batter,
    bowler: review.bowler,
    takenByRole: review.takenByRole,
    takenByTeam: review.takenByTeam,
    takenByShort: review.takenByShort,
    outcome: review.outcome,
    retained: Boolean(review.retained),
    beforeStatement: review.beforeStatement,
    afterStatement: review.afterStatement,
    createdAt,
  };
}

/**
 * Derive per-innings DRS quota from explicit `match.drs` settings, `leagueName`, or `format`.
 * Test / Day-Night Test -> 3, Challengers/Emerging -> 1, Premier T20/ODI -> 2, disabled/0 -> 0.
 */
export function resolveLeagueDrsQuota(match) {
  const raw = match?.drs;
  if (raw?.enabled === false || raw?.maxReviewsPerInnings === 0) {
    return { enabled: false, maxReviewsPerInnings: 0 };
  }

  if (
    typeof raw?.maxReviewsPerInnings === 'number' &&
    Number.isFinite(raw.maxReviewsPerInnings) &&
    raw.maxReviewsPerInnings > 0
  ) {
    return {
      enabled: true,
      maxReviewsPerInnings: Math.min(5, Math.floor(raw.maxReviewsPerInnings)),
    };
  }

  const league =
    typeof match?.leagueName === 'string' ? match.leagueName.toLowerCase() : '';
  const format =
    typeof match?.format === 'string' ? match.format.toLowerCase() : '';

  if (format.includes('test') || league.includes('world test championship')) {
    return { enabled: true, maxReviewsPerInnings: 3 };
  }

  if (league.includes('challengers') || league.includes('emerging')) {
    return { enabled: true, maxReviewsPerInnings: 1 };
  }

  return { enabled: true, maxReviewsPerInnings: DEFAULT_DRS_MAX_REVIEWS };
}

/**
 * Normalize DRS state for both new and legacy Match documents using league/format rules.
 */
export function resolveMatchDrs(match) {
  const quota = resolveLeagueDrsQuota(match);
  if (!quota.enabled || quota.maxReviewsPerInnings <= 0) {
    return {
      enabled: false,
      maxReviewsPerInnings: 0,
      battingRemaining: 0,
      bowlingRemaining: 0,
      reviews: [],
    };
  }

  const raw = match?.drs;
  const maxReviews = quota.maxReviewsPerInnings;

  const clampRemaining = (val) => {
    if (typeof val !== 'number' || !Number.isFinite(val)) {
      return maxReviews;
    }
    return Math.max(0, Math.min(maxReviews, Math.floor(val)));
  };

  const reviews = Array.isArray(raw?.reviews)
    ? raw.reviews.map(serializeDrsReview)
    : [];

  return {
    enabled: true,
    maxReviewsPerInnings: maxReviews,
    battingRemaining: clampRemaining(raw?.battingRemaining),
    bowlingRemaining: clampRemaining(raw?.bowlingRemaining),
    reviews,
  };
}

/**
 * Pure cricket DRS rule engine:
 * - Successful (decision overturned): retained = true, remaining count unchanged.
 * - Unsuccessful (umpire call upheld): retained = false, remaining count - 1 (min 0).
 */
export function applyDrsOutcome(drsState, reviewInput) {
  const current = resolveMatchDrs({ drs: drsState });
  if (!current.enabled) {
    return { drs: current, review: null };
  }

  const isSuccessful = reviewInput.outcome === 'successful';
  const retained = isSuccessful;
  const takenByRole = reviewInput.takenByRole === 'bowling' ? 'bowling' : 'batting';

  let battingRemaining = current.battingRemaining;
  let bowlingRemaining = current.bowlingRemaining;

  if (!isSuccessful) {
    if (takenByRole === 'batting') {
      battingRemaining = Math.max(0, battingRemaining - 1);
    } else {
      bowlingRemaining = Math.max(0, bowlingRemaining - 1);
    }
  }

  const review = serializeDrsReview({
    reviewNumber: current.reviews.length + 1,
    innings: reviewInput.innings,
    over: reviewInput.over,
    ballInOver: reviewInput.ballInOver,
    overLabel: reviewInput.overLabel,
    seq: reviewInput.seq,
    batter: reviewInput.batter,
    bowler: reviewInput.bowler,
    takenByRole,
    takenByTeam: reviewInput.takenByTeam,
    takenByShort: reviewInput.takenByShort,
    outcome: isSuccessful ? 'successful' : 'unsuccessful',
    retained,
    beforeStatement: reviewInput.beforeStatement,
    afterStatement: reviewInput.afterStatement,
    createdAt: reviewInput.createdAt ?? new Date(),
  });

  return {
    drs: {
      enabled: true,
      maxReviewsPerInnings: current.maxReviewsPerInnings,
      battingRemaining,
      bowlingRemaining,
      reviews: [...current.reviews, review],
    },
    review,
  };
}

/**
 * Resolve cricket ball color ('red' | 'white' | 'pink') from an explicit match.ballType
 * override or match.format / isDayNight metadata so legacy MongoDB docs work cleanly.
 */
export function resolveMatchBallType(match) {
  if (typeof match?.ballType === 'string') {
    const explicit = match.ballType.trim().toLowerCase();
    if (VALID_BALL_TYPES.has(explicit)) {
      return explicit;
    }
  }

  const format = typeof match?.format === 'string' ? match.format.toLowerCase() : '';
  if (format.includes('pink')) {
    return 'pink';
  }

  const isDayNight =
    match?.isDayNight === true ||
    format.includes('day-night') ||
    format.includes('day/night') ||
    /\bd\/n\b/.test(format);

  if (format.includes('test')) {
    return isDayNight ? 'pink' : 'red';
  }

  return 'white';
}

/**
 * Build a clean API/WebSocket summary view of a Match document.
 */
export function computeMatchSummary(matchDoc) {
  if (!matchDoc) {
    return null;
  }

  const teams = (matchDoc.teams || []).map((team) => ({
    name: team.name,
    shortName: team.shortName,
    players: Array.isArray(team.players) ? [...team.players] : [],
  }));

  const innings = (matchDoc.innings || []).map((inn) => {
    const battingTeam = teams[inn.battingTeamIndex];
    const bowlingTeam = teams[inn.bowlingTeamIndex];
    const wides = inn.extras?.wides ?? 0;
    const noballs = inn.extras?.noballs ?? 0;
    const legalBalls = inn.legalBalls ?? 0;
    const runs = inn.runs ?? 0;

    return {
      battingTeam: battingTeam?.name || '',
      bowlingTeam: bowlingTeam?.name || '',
      shortName: battingTeam?.shortName || '',
      runs,
      wickets: inn.wickets ?? 0,
      legalBalls,
      overs: formatOvers(legalBalls),
      runRate: calcRunRate(runs, legalBalls),
      extras: {
        wides,
        noballs,
        total: wides + noballs,
      },
    };
  });

  const activeIdx = Math.max(0, (matchDoc.currentInnings || 1) - 1);
  const activeInn = matchDoc.innings?.[activeIdx];
  const battingPlayers = activeInn ? teams[activeInn.battingTeamIndex]?.players || [] : [];
  const bowlingPlayers = activeInn ? teams[activeInn.bowlingTeamIndex]?.players || [] : [];

  const lastBallAt =
    matchDoc.lastBallAt instanceof Date
      ? matchDoc.lastBallAt.toISOString()
      : matchDoc.lastBallAt
        ? new Date(matchDoc.lastBallAt).toISOString()
        : null;

  return {
    id: matchDoc.id,
    title: matchDoc.title,
    format: matchDoc.format,
    ballType: resolveMatchBallType(matchDoc),
    category: matchDoc.category === 'women' ? 'women' : 'men',
    oversPerInnings: matchDoc.oversPerInnings,
    status: matchDoc.status,
    cycle: matchDoc.cycle,
    currentInnings: matchDoc.currentInnings,
    target: matchDoc.target ?? null,
    result: matchDoc.result || '',
    tossText: matchDoc.tossText || '',
    teams,
    lastSeq: matchDoc.lastSeq ?? 0,
    lastBallAt,
    striker: activeInn ? battingPlayers[activeInn.strikerIndex] || '' : '',
    nonStriker: activeInn ? battingPlayers[activeInn.nonStrikerIndex] || '' : '',
    bowler: activeInn ? bowlingPlayers[activeInn.bowlerIndex] || '' : '',
    innings,
    drs: resolveMatchDrs(matchDoc),
    inningsSummaries: Array.isArray(matchDoc.inningsSummaries)
      ? matchDoc.inningsSummaries.map(serializeInningsSummary)
      : [],
  };
}
