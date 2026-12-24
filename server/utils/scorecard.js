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
  };
}
