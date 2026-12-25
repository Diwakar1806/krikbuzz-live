import { formatOvers, calcRunRate } from './scorecard.js';

const REFUSAL_MESSAGE = "I don't have that information in the current match data.";

// Ungrounded topics/attributes absent from our match schema — checked before intent matching
const UNGROUNDED_TOPIC_PATTERN =
  /\b(?:weather|rain|raining|forecast|temperature|temp|humidity|wind|clouds?|stadium|venue|ground|pitch|umpire|referee|crowd|attendance|spectators?|tickets?|prize|sponsors?|coach|captain|salary|auction|age|height|weight|birthdate|birthday|born|career|history|injured|injury|injuries|ipl|world\s+cup|ranji|ashes|betting|odds|fantasy|dream11)\b/;

function isFormatMismatch(q, matchFormat) {
  const fmt = String(matchFormat || '').toLowerCase();
  const isT20 = fmt.includes('t20');
  const isOdi = fmt.includes('odi') || fmt.includes('one day');
  const isTest = fmt.includes('test');

  if (/\b(?:odi|one[- ]day)\b/.test(q) && !isOdi) return true;
  if (/\btest\s+(?:match|series|career|cricket|average|runs|wickets)\b/.test(q) && !isTest) {
    return true;
  }
  if (/\bt20i?\b/.test(q) && !isT20) return true;
  return false;
}

// Refuse future outcome predictions while allowing factual chase questions ("will MM need to win?")
const PREDICTION_PATTERN =
  /\b(?:who\s+will\s+win|who'?s\s+going\s+to\s+win|who\s+is\s+going\s+to\s+win|going\s+to\s+win|gonna\s+win|win\s+probability|likely\s+to\s+win|chance\s+of\s+winning|predict(?:ion)?)\b/;
const WILL_WIN_PATTERN =
  /\bwill\s+(?:(?!\bneed\b|\bneeds\b|\brequire\b|\bhave\b|\bto\s+win\b)[^?!.]){1,40}\bwin\b/;

const NON_PLAYER_WORDS = new Set([
  'the',
  'this',
  'that',
  'our',
  'my',
  'your',
  'his',
  'her',
  'its',
  'any',
  'all',
  'some',
  'both',
  'each',
  'every',
  'either',
  'neither',
  'first',
  'second',
  'third',
  'next',
  'last',
  'new',
  'current',
  'active',
  'opening',
  'other',
  'winning',
  'losing',
  'chasing',
  'batting',
  'bowling',
  'top',
  'best',
  'highest',
  'lowest',
  'team',
  'teams',
  'match',
  'game',
  'innings',
  'over',
  'overs',
  'bowler',
  'bowlers',
  'batter',
  'batters',
  'batsman',
  'batsmen',
  'opener',
  'openers',
  'squad',
  'lineup',
  'player',
  'players',
  'anyone',
  'someone',
  'everyone',
  'nobody',
  'they',
  'them',
  'their',
  'he',
  'him',
  'she',
  'who',
  'what',
  'which',
  'many',
  'much',
  'more',
  'most',
  'runs',
  'wickets',
  'fours',
  'sixes',
  'extras',
  'boundaries',
  'score',
  'target',
  'chase',
  'total',
  'live',
  'today',
  'club',
  'xi',
]);

// Well-known real-world cricketer names checked only if not present in the active roster
export const KNOWN_EXTERNAL_PLAYERS = [
  'virat kohli',
  'kohli',
  'rohit sharma',
  'rohit',
  'ms dhoni',
  'dhoni',
  'jasprit bumrah',
  'bumrah',
  'sachin tendulkar',
  'tendulkar',
  'sachin',
  'hardik pandya',
  'hardik',
  'ravindra jadeja',
  'jadeja',
  'shubman gill',
  'gill',
  'rishabh pant',
  'pant',
  'kl rahul',
  'suryakumar yadav',
  'mohammed shami',
  'shami',
  'mohammed siraj',
  'siraj',
  'ben stokes',
  'stokes',
  'joe root',
  'kane williamson',
  'williamson',
  'babar azam',
  'babar',
  'shaheen afridi',
  'pat cummins',
  'cummins',
  'mitchell starc',
  'starc',
  'travis head',
  'glenn maxwell',
  'maxwell',
  'david warner',
  'warner',
  'steve smith',
  'chris gayle',
  'gayle',
  'ab de villiers',
  'de villiers',
  'rashid khan',
];

function formatDismissal(ball) {
  if (ball.dismissalType === 'runout') {
    return 'run out';
  }
  return `${ball.dismissalType || 'out'} b ${ball.bowler}`;
}

function formatOverChip(ball) {
  if (ball.isWicket) return 'W';
  if (ball.extraType === 'wide') {
    const ex = Number(ball.extraRuns ?? 1);
    return ex > 1 ? `${ex}wd` : 'wd';
  }
  if (ball.extraType === 'noball') {
    const offBat = Number(ball.runsOffBat || 0);
    return offBat > 0 ? `nb+${offBat}` : 'nb';
  }
  return String(Number(ball.runsOffBat || 0));
}

function computeInningsStats({
  inningsNumber,
  innMeta,
  teams,
  balls,
  isCurrentInnings,
  isMatchCompleted,
}) {
  const battingTeam = innMeta ? teams[innMeta.battingTeamIndex] : teams[inningsNumber - 1];
  const bowlingTeam = innMeta
    ? teams[innMeta.bowlingTeamIndex]
    : teams[inningsNumber === 1 ? 1 : 0];

  const activeStrikerName =
    innMeta && battingTeam ? battingTeam.players[innMeta.strikerIndex] || '' : '';
  const activeNonStrikerName =
    innMeta && battingTeam ? battingTeam.players[innMeta.nonStrikerIndex] || '' : '';

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let wides = 0;
  let noballs = 0;
  let fours = 0;
  let sixes = 0;

  const batterMap = new Map();
  const bowlerMap = new Map();
  const oversMap = new Map();
  const fallOfWickets = [];

  function ensureBatter(name) {
    if (!batterMap.has(name)) {
      batterMap.set(name, {
        name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
        dismissal: null,
      });
    }
    return batterMap.get(name);
  }

  function ensureBowler(name) {
    if (!bowlerMap.has(name)) {
      bowlerMap.set(name, {
        name,
        legalBalls: 0,
        runsConceded: 0,
        wickets: 0,
        wides: 0,
        noballs: 0,
      });
    }
    return bowlerMap.get(name);
  }

  for (const ball of balls) {
    const isWide = ball.extraType === 'wide';
    const isNoBall = ball.extraType === 'noball';
    const isLegal = ball.isLegal !== undefined ? Boolean(ball.isLegal) : !isWide && !isNoBall;
    const runsOffBat = Number(ball.runsOffBat || 0);
    const extraRuns = Number(ball.extraRuns || 0);
    const ballRuns = Number(ball.runs ?? runsOffBat + extraRuns);

    runs += ballRuns;
    if (isLegal) legalBalls += 1;
    if (isWide) wides += extraRuns || 1;
    if (isNoBall) noballs += extraRuns || 1;
    if (runsOffBat === 4) fours += 1;
    if (runsOffBat === 6) sixes += 1;

    const batterRow = ensureBatter(ball.batter);
    batterRow.runs += runsOffBat;
    // Cricket rule: no-balls count as balls faced by the batter; wides do not
    if (!isWide) {
      batterRow.balls += 1;
    }
    if (runsOffBat === 4) batterRow.fours += 1;
    if (runsOffBat === 6) batterRow.sixes += 1;

    const bowlerRow = ensureBowler(ball.bowler);
    bowlerRow.runsConceded += ballRuns;
    if (isLegal) bowlerRow.legalBalls += 1;
    if (isWide) bowlerRow.wides += extraRuns || 1;
    if (isNoBall) bowlerRow.noballs += extraRuns || 1;
    // Run-outs are not credited to the bowler
    if (ball.isWicket && ball.dismissalType !== 'runout') {
      bowlerRow.wickets += 1;
    }

    const overNum = Number(ball.over || Math.floor(Math.max(0, legalBalls - (isLegal ? 1 : 0)) / 6) + 1);
    if (!oversMap.has(overNum)) {
      oversMap.set(overNum, {
        over: overNum,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        extras: 0,
        chips: [],
      });
    }
    const overRow = oversMap.get(overNum);
    overRow.runs += ballRuns;
    if (isLegal) overRow.legalBalls += 1;
    if (isWide || isNoBall) overRow.extras += extraRuns || 1;
    if (ball.isWicket) overRow.wickets += 1;
    overRow.chips.push(formatOverChip(ball));

    if (ball.isWicket) {
      wickets += 1;
      const dismissal = formatDismissal(ball);
      batterRow.isOut = true;
      batterRow.dismissal = dismissal;
      fallOfWickets.push({
        wicketNumber: wickets,
        batter: ball.batter,
        dismissal,
        bowler: ball.bowler,
        overLabel: ball.overLabel,
        score: `${runs}/${wickets}`,
        seq: ball.seq,
      });
    }
  }

  // Ensure crease batters appear with 0 stats before facing their first ball
  if (isCurrentInnings && innMeta && !isMatchCompleted) {
    if (activeStrikerName) ensureBatter(activeStrikerName);
    if (activeNonStrikerName) ensureBatter(activeNonStrikerName);
  }

  const batting = Array.from(batterMap.values()).map((row) => ({
    name: row.name,
    runs: row.runs,
    balls: row.balls,
    fours: row.fours,
    sixes: row.sixes,
    strikeRate: row.balls > 0 ? Number(((row.runs / row.balls) * 100).toFixed(1)) : 0,
    isOut: row.isOut,
    dismissal: row.dismissal,
    currentlyBatting:
      isCurrentInnings &&
      !isMatchCompleted &&
      !row.isOut &&
      (row.name === activeStrikerName || row.name === activeNonStrikerName),
  }));

  const bowling = Array.from(bowlerMap.values()).map((row) => ({
    name: row.name,
    legalBalls: row.legalBalls,
    overs: formatOvers(row.legalBalls),
    runsConceded: row.runsConceded,
    wickets: row.wickets,
    wides: row.wides,
    noballs: row.noballs,
    economy: calcRunRate(row.runsConceded, row.legalBalls),
  }));

  const oversBreakdown = Array.from(oversMap.values())
    .sort((a, b) => a.over - b.over)
    .map((row) => ({
      over: row.over,
      runs: row.runs,
      wickets: row.wickets,
      legalBalls: row.legalBalls,
      extras: row.extras,
      summary: `${row.chips.join(' ')} (${row.runs} ${row.runs === 1 ? 'run' : 'runs'}, ${row.wickets} ${row.wickets === 1 ? 'wkt' : 'wkts'})`,
    }));

  const scoredBatters = batting.filter((b) => b.runs > 0);
  scoredBatters.sort((a, b) => b.runs - a.runs || a.balls - b.balls);
  const topBatter = scoredBatters[0] || null;

  const wicketBowlers = bowling.filter((b) => b.wickets > 0);
  wicketBowlers.sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded);
  const topBowler = wicketBowlers[0] || null;

  return {
    inningsNumber,
    battingTeam: battingTeam?.name || '',
    bowlingTeam: bowlingTeam?.name || '',
    shortName: battingTeam?.shortName || '',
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
    fours,
    sixes,
    batting,
    bowling,
    oversBreakdown,
    fallOfWickets,
    topBatter,
    topBowler,
  };
}

/**
 * Deterministically compute every authoritative match fact solely from MongoDB documents.
 * Pure and side-effect-free so it can be unit-tested and injected verbatim into LLM prompts.
 */
export function buildMatchStats(matchDoc, cycleBalls = []) {
  const teams = (matchDoc.teams || []).map((team) => ({
    name: team.name,
    shortName: team.shortName,
    players: Array.isArray(team.players) ? [...team.players] : [],
  }));

  const currentInnings = matchDoc.currentInnings || 1;
  const activeIdx = Math.max(0, currentInnings - 1);
  const activeInn = matchDoc.innings?.[activeIdx];
  const battingPlayers = activeInn ? teams[activeInn.battingTeamIndex]?.players || [] : [];
  const bowlingPlayers = activeInn ? teams[activeInn.bowlingTeamIndex]?.players || [] : [];
  const isMatchCompleted = matchDoc.status === 'completed';

  const inn1Balls = [];
  const inn2Balls = [];
  for (const ball of cycleBalls) {
    if (ball.innings === 1) inn1Balls.push(ball);
    else if (ball.innings === 2) inn2Balls.push(ball);
  }

  const innings = [
    computeInningsStats({
      inningsNumber: 1,
      innMeta: matchDoc.innings?.[0],
      teams,
      balls: inn1Balls,
      isCurrentInnings: currentInnings === 1,
      isMatchCompleted,
    }),
    computeInningsStats({
      inningsNumber: 2,
      innMeta: matchDoc.innings?.[1],
      teams,
      balls: inn2Balls,
      isCurrentInnings: currentInnings === 2,
      isMatchCompleted,
    }),
  ];

  const oversPerInnings = matchDoc.oversPerInnings || 20;
  const target = matchDoc.target ?? null;

  let chase = null;
  if (currentInnings === 2 && target !== null) {
    const inn2 = innings[1];
    const runsNeeded = Math.max(0, target - inn2.runs);
    const ballsRemaining = Math.max(0, oversPerInnings * 6 - inn2.legalBalls);
    const requiredRunRate =
      ballsRemaining === 0 || runsNeeded === 0
        ? null
        : calcRunRate(runsNeeded, ballsRemaining);
    chase = {
      target,
      runsNeeded,
      ballsRemaining,
      requiredRunRate,
    };
  }

  // Overall leaders across both innings in the current match cycle
  const allBatters = [];
  const allBowlers = [];
  for (const inn of innings) {
    for (const b of inn.batting) {
      if (b.runs > 0) {
        allBatters.push({
          name: b.name,
          team: inn.battingTeam,
          innings: inn.inningsNumber,
          runs: b.runs,
          balls: b.balls,
          fours: b.fours,
          sixes: b.sixes,
          strikeRate: b.strikeRate,
        });
      }
    }
    for (const bw of inn.bowling) {
      if (bw.wickets > 0) {
        allBowlers.push({
          name: bw.name,
          team: inn.bowlingTeam,
          innings: inn.inningsNumber,
          wickets: bw.wickets,
          runsConceded: bw.runsConceded,
          overs: bw.overs,
          economy: bw.economy,
        });
      }
    }
  }
  allBatters.sort((a, b) => b.runs - a.runs || a.balls - b.balls);
  allBowlers.sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded);

  const recentBalls = cycleBalls.slice(-12).map((ball) => ({
    seq: ball.seq,
    innings: ball.innings,
    over: ball.over,
    overLabel: ball.overLabel,
    batter: ball.batter,
    bowler: ball.bowler,
    runs: ball.runs,
    runsOffBat: ball.runsOffBat,
    extraType: ball.extraType,
    isWicket: Boolean(ball.isWicket),
    dismissalType: ball.dismissalType ?? null,
    description: ball.description || '',
    scoreAfter: {
      runs: ball.scoreAfter?.runs ?? 0,
      wickets: ball.scoreAfter?.wickets ?? 0,
      legalBalls: ball.scoreAfter?.legalBalls ?? 0,
      overs: ball.scoreAfter?.overs ?? '0.0',
      runRate: ball.scoreAfter?.runRate ?? 0,
    },
  }));

  return {
    id: matchDoc.id,
    title: matchDoc.title,
    format: matchDoc.format || 'T20',
    oversPerInnings,
    status: matchDoc.status,
    cycle: matchDoc.cycle,
    currentInnings,
    tossText: matchDoc.tossText || '',
    result: matchDoc.result || '',
    target,
    lastSeq: matchDoc.lastSeq ?? 0,
    teams,
    striker: activeInn ? battingPlayers[activeInn.strikerIndex] || '' : '',
    nonStriker: activeInn ? battingPlayers[activeInn.nonStrikerIndex] || '' : '',
    bowler: activeInn ? bowlingPlayers[activeInn.bowlerIndex] || '' : '',
    chase,
    innings,
    topScorer: allBatters[0] || null,
    topWicketTaker: allBowlers[0] || null,
    recentBalls,
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildRosterLookup(stats) {
  const fullNames = new Set();
  const tokens = new Set();
  const allPlayers = [];

  for (const team of stats.teams || []) {
    for (const player of team.players || []) {
      const lower = player.toLowerCase();
      fullNames.add(lower);
      allPlayers.push({ name: player, team: team.name });
      for (const part of lower.split(/\s+/)) {
        if (part.length >= 3) tokens.add(part);
      }
    }
  }
  return { fullNames, tokens, allPlayers };
}

function mentionsExternalPlayer(q, roster) {
  for (const ext of KNOWN_EXTERNAL_PLAYERS) {
    if (roster.fullNames.has(ext) || roster.tokens.has(ext)) {
      continue;
    }
    if (new RegExp(`\\b${escapeRegex(ext)}\\b`).test(q)) {
      return true;
    }
  }
  return false;
}

/**
 * Post-check helper to catch LLM mentions of real-world cricketers absent from match squads.
 */
export function containsExternalPlayerMention(text, matchOrStats) {
  if (!text || typeof text !== 'string') {
    return false;
  }
  const roster = buildRosterLookup(matchOrStats || {});
  return mentionsExternalPlayer(text.toLowerCase(), roster);
}

function buildTeamTokens(stats) {
  const tokens = new Set();
  for (const team of stats.teams || []) {
    if (team.name) {
      tokens.add(team.name.toLowerCase());
      for (const part of team.name.toLowerCase().split(/\s+/)) {
        if (part.length >= 3 && !NON_PLAYER_WORDS.has(part)) {
          tokens.add(part);
        }
      }
    }
    if (team.shortName) {
      tokens.add(team.shortName.toLowerCase());
    }
  }
  return tokens;
}

function findTeamInQuestion(q, stats) {
  for (const team of stats.teams || []) {
    if (team.name && new RegExp(`\\b${escapeRegex(team.name.toLowerCase())}\\b`).test(q)) {
      return team;
    }
  }
  for (const team of stats.teams || []) {
    if (team.shortName && new RegExp(`\\b${escapeRegex(team.shortName.toLowerCase())}\\b`).test(q)) {
      return team;
    }
  }
  for (const team of stats.teams || []) {
    const parts = (team.name || '')
      .toLowerCase()
      .split(/\s+/)
      .filter((p) => p.length >= 4 && !NON_PLAYER_WORDS.has(p));
    if (parts.some((p) => new RegExp(`\\b${escapeRegex(p)}\\b`).test(q))) {
      return team;
    }
  }
  return null;
}

function isKnownRosterOrTeam(candidate, roster, teamTokens) {
  const lower = candidate.toLowerCase().trim();
  if (!lower) return true;
  if (roster.fullNames.has(lower) || teamTokens.has(lower)) return true;
  const parts = lower.split(/\s+/).filter(Boolean);
  if (parts.every((part) => NON_PLAYER_WORDS.has(part) || teamTokens.has(part))) {
    return true;
  }
  if (parts.length === 1 && roster.tokens.has(parts[0])) return true;
  return false;
}

function mentionsUnknownPlayer(rawQuestion, roster, stats) {
  const teamTokens = buildTeamTokens(stats);
  const candidatePatterns = [
    /\b(?:did|does|has|have|was)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\s+(?:score|scored|take|took|bowl|bowled|bat|batted|play|played|hit|get|make|made|concede)\b/g,
    /\b(?:about|for|of)\s+([A-Z][a-z]+\s+[A-Z][a-z]+)(?:\s+(?:stats|score|runs|wickets|batting|bowling|figures))?\b/g,
    /\b([A-Z][a-z]+\s+[A-Z][a-z]+)(?:'s|s')\s+(?:score|runs|wickets|stats|average|strike\s+rate|economy|batting|bowling)\b/g,
    /\b(?:did|does|has)\s+([a-z]+(?:\s+[a-z]+){1,2})\s+(?:score|take|bowl|bat|play|hit|make|concede)\b/gi,
  ];

  for (const pattern of candidatePatterns) {
    let match = pattern.exec(rawQuestion);
    while (match !== null) {
      const candidate = match[1].trim();
      if (!isKnownRosterOrTeam(candidate, roster, teamTokens)) {
        return true;
      }
      match = pattern.exec(rawQuestion);
    }
  }
  return false;
}

function findPlayerInQuestion(q, roster) {
  // Prefer exact full-name matches before single-token lookups
  for (const entry of roster.allPlayers) {
    const lower = entry.name.toLowerCase();
    if (new RegExp(`\\b${escapeRegex(lower)}\\b`).test(q)) {
      return { player: entry, ambiguous: false };
    }
  }

  const firstCounts = new Map();
  const surnameCounts = new Map();
  for (const entry of roster.allPlayers) {
    const parts = entry.name.toLowerCase().split(/\s+/);
    const first = parts[0];
    const surname = parts[parts.length - 1];
    if (first.length >= 4) {
      firstCounts.set(first, (firstCounts.get(first) || 0) + 1);
    }
    if (surname.length >= 4) {
      surnameCounts.set(surname, (surnameCounts.get(surname) || 0) + 1);
    }
  }

  for (const entry of roster.allPlayers) {
    const parts = entry.name.toLowerCase().split(/\s+/);
    const surname = parts[parts.length - 1];
    if (surname.length >= 4 && new RegExp(`\\b${escapeRegex(surname)}\\b`).test(q)) {
      if (surnameCounts.get(surname) === 1) {
        return { player: entry, ambiguous: false };
      }
      return { player: null, ambiguous: true };
    }
  }

  for (const entry of roster.allPlayers) {
    const parts = entry.name.toLowerCase().split(/\s+/);
    const first = parts[0];
    if (first.length >= 4 && new RegExp(`\\b${escapeRegex(first)}\\b`).test(q)) {
      if (firstCounts.get(first) === 1) {
        return { player: entry, ambiguous: false };
      }
      return { player: null, ambiguous: true };
    }
  }

  return { player: null, ambiguous: false };
}

function getTeamTopScorer(stats, teamName) {
  const candidates = [];
  for (const inn of stats.innings) {
    if (inn.battingTeam !== teamName) continue;
    for (const b of inn.batting) {
      if (b.runs > 0) {
        candidates.push({ ...b, team: inn.battingTeam });
      }
    }
  }
  candidates.sort((a, b) => b.runs - a.runs || a.balls - b.balls);
  return candidates[0] || null;
}

function getTeamTopWicketTaker(stats, teamName) {
  const candidates = [];
  for (const inn of stats.innings) {
    if (inn.bowlingTeam !== teamName) continue;
    for (const bw of inn.bowling) {
      if (bw.wickets > 0) {
        candidates.push({ ...bw, team: inn.bowlingTeam });
      }
    }
  }
  candidates.sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded);
  return candidates[0] || null;
}

function formatExtrasWord(count) {
  return count === 1 ? '1 extra' : `${count} extras`;
}

function formatScoreLine(inn) {
  return `${inn.battingTeam} ${inn.runs}/${inn.wickets} in ${inn.overs} overs (RR ${inn.runRate})`;
}

/**
 * Deterministic, strictly grounded Q&A fallback used when Groq is unavailable,
 * rate-limited, or unconfigured. Never speculates or invents missing facts.
 */
export function buildFallbackAnswer(question, stats) {
  if (!question || !stats) {
    return REFUSAL_MESSAGE;
  }

  const rawQuestion = String(question).trim();
  const q = rawQuestion.toLowerCase();
  if (!q) {
    return REFUSAL_MESSAGE;
  }

  const roster = buildRosterLookup(stats);

  // Refuse out-of-scope, ungrounded, format-mismatch, prediction, external-player, or unknown-player questions
  if (
    UNGROUNDED_TOPIC_PATTERN.test(q) ||
    isFormatMismatch(q, stats.format) ||
    PREDICTION_PATTERN.test(q) ||
    WILL_WIN_PATTERN.test(q) ||
    mentionsExternalPlayer(q, roster) ||
    mentionsUnknownPlayer(rawQuestion, roster, stats)
  ) {
    return REFUSAL_MESSAGE;
  }

  const requestedTeam = findTeamInQuestion(q, stats);

  const inn1 = stats.innings[0];
  const inn2 = stats.innings[1];
  const activeInn = stats.innings[Math.max(0, (stats.currentInnings || 1) - 1)] || inn1;
  const inn2Started = Boolean(inn2 && (inn2.legalBalls > 0 || inn2.runs > 0 || inn2.wickets > 0 || stats.currentInnings === 2));

  // 1. Toss
  if (/\btoss\b/.test(q)) {
    return stats.tossText ? `${stats.tossText}.` : REFUSAL_MESSAGE;
  }

  // 2. Match result / winner
  if (/\b(?:result|winner|who\s+won)\b/.test(q)) {
    if (stats.status === 'completed' && stats.result) {
      return `${stats.result}.`;
    }
    return `The match is still live. Currently ${formatScoreLine(activeInn)}.`;
  }

  // 3. Specific over lookup
  const overMatch = q.match(/\bover\s+(\d+)\b/);
  if (overMatch) {
    const overNum = Number(overMatch[1]);
    const maxOvers = stats.oversPerInnings || 20;
    if (!Number.isInteger(overNum) || overNum < 1 || overNum > maxOvers) {
      return `Over ${overNum} is outside this ${maxOvers}-over innings. Valid overs are 1 to ${maxOvers}.`;
    }
    const innMatch = q.match(/\binnings?\s*(1|2)\b/);
    const targetInnings = innMatch ? Number(innMatch[1]) : stats.currentInnings;
    const inn = stats.innings[targetInnings - 1];
    const entry = inn?.oversBreakdown?.find((o) => o.over === overNum);
    if (!entry) {
      return `Over ${overNum} of innings ${targetInnings} has not been bowled yet.`;
    }
    return `Innings ${targetInnings}, Over ${overNum}: ${entry.runs} ${entry.runs === 1 ? 'run' : 'runs'}, ${entry.wickets} ${entry.wickets === 1 ? 'wicket' : 'wickets'}, ${formatExtrasWord(entry.extras)} — ${entry.summary}.`;
  }

  // 4. Last / previous / latest over
  if (/\b(?:last|previous|latest|recent)\s+over\b/.test(q)) {
    const sourceInn =
      activeInn.oversBreakdown.length > 0 ? activeInn : inn1;
    const lastOver = sourceInn.oversBreakdown[sourceInn.oversBreakdown.length - 1];
    if (!lastOver) {
      return 'No overs have been bowled yet.';
    }
    return `Innings ${sourceInn.inningsNumber}, Over ${lastOver.over}: ${lastOver.runs} ${lastOver.runs === 1 ? 'run' : 'runs'}, ${lastOver.wickets} ${lastOver.wickets === 1 ? 'wicket' : 'wickets'}, ${formatExtrasWord(lastOver.extras)} — ${lastOver.summary}.`;
  }

  // 5. Target / chase / required run rate
  if (/\b(?:target|need|needs|needed|require|required|chase|chasing|rrr)\b/.test(q)) {
    if (stats.chase) {
      const rrrText =
        stats.chase.requiredRunRate !== null
          ? `, required run rate ${stats.chase.requiredRunRate}`
          : '';
      return `Target is ${stats.chase.target}. ${activeInn.battingTeam} need ${stats.chase.runsNeeded} runs from ${stats.chase.ballsRemaining} balls${rrrText}.`;
    }
    if (stats.status === 'completed' && stats.target !== null) {
      return `The target was ${stats.target}. ${stats.result}.`;
    }
    return `No target has been set yet. Innings 1 is still underway: ${formatScoreLine(inn1)}.`;
  }

  // 6. Top scorer (honors team filter when a team name/shortName is mentioned)
  if (/\b(?:top\s+scorer|highest\s+scorer|most\s+runs|highest\s+runs|leading\s+batter|top\s+batter|best\s+batter)\b/.test(q)) {
    const top = requestedTeam
      ? getTeamTopScorer(stats, requestedTeam.name)
      : stats.topScorer;
    if (!top) {
      return requestedTeam
        ? `No runs have been scored yet by ${requestedTeam.name}.`
        : 'No runs have been scored yet.';
    }
    return `Top scorer${requestedTeam ? ` for ${requestedTeam.name}` : ''} is ${top.name} (${top.team}) with ${top.runs} runs off ${top.balls} balls (${top.fours} fours, ${top.sixes} sixes, SR ${top.strikeRate}).`;
  }

  // 7. Top wicket taker (honors team filter when a team name/shortName is mentioned)
  if (/\b(?:top\s+wicket|most\s+wickets|leading\s+bowler|top\s+bowler|best\s+bowler|best\s+bowling)\b/.test(q)) {
    const top = requestedTeam
      ? getTeamTopWicketTaker(stats, requestedTeam.name)
      : stats.topWicketTaker;
    if (!top) {
      return requestedTeam
        ? `No wickets have been taken by a ${requestedTeam.name} bowler yet.`
        : 'No wickets have been taken by a bowler yet.';
    }
    return `Top wicket-taker${requestedTeam ? ` for ${requestedTeam.name}` : ''} is ${top.name} (${top.team}) with ${top.wickets}/${top.runsConceded} in ${top.overs} overs (econ ${top.economy}).`;
  }

  // 8. Direct player lookup (runs before generic score/wicket intents)
  const playerMatch = findPlayerInQuestion(q, roster);
  if (playerMatch.ambiguous) {
    return 'Multiple players share that name in the current squads. Please include the full player name.';
  }
  const matchedPlayer = playerMatch.player;
  if (matchedPlayer) {
    const parts = [];
    for (const inn of stats.innings) {
      const bat = inn.batting.find((b) => b.name === matchedPlayer.name);
      if (bat) {
        const status = bat.isOut ? `out (${bat.dismissal})` : bat.currentlyBatting ? 'batting' : 'not out';
        parts.push(
          `Batting (Innings ${inn.inningsNumber}): ${bat.runs} (${bat.balls} balls, ${bat.fours} fours, ${bat.sixes} sixes, SR ${bat.strikeRate}, ${status})`
        );
      }
      const bowl = inn.bowling.find((bw) => bw.name === matchedPlayer.name);
      if (bowl) {
        parts.push(
          `Bowling (Innings ${inn.inningsNumber}): ${bowl.wickets}/${bowl.runsConceded} in ${bowl.overs} overs (econ ${bowl.economy}, ${bowl.wides} wd, ${bowl.noballs} nb)`
        );
      }
    }
    if (parts.length === 0) {
      return `${matchedPlayer.name} (${matchedPlayer.team}) has not batted or bowled yet in the current match.`;
    }
    return `${matchedPlayer.name} (${matchedPlayer.team}) — ${parts.join('. ')}.`;
  }

  // 9. Extras / wides / no-balls
  if (/\b(?:extras?|wides?|no[\s-]?balls?)\b/.test(q)) {
    const formatExtras = (inn) =>
      `${inn.battingTeam} extras: ${inn.extras.total} (${inn.extras.wides} wides, ${inn.extras.noballs} no-balls)`;
    if (inn2Started) {
      return `${formatExtras(inn1)}. ${formatExtras(inn2)}.`;
    }
    return `${formatExtras(inn1)}.`;
  }

  // 10. Boundaries / fours / sixes
  if (/\b(?:boundar(?:y|ies)|fours?|six(?:es)?|4s|6s)\b/.test(q)) {
    const formatBoundaries = (inn) =>
      `${inn.battingTeam}: ${inn.fours} fours and ${inn.sixes} sixes`;
    if (inn2Started) {
      return `${formatBoundaries(inn1)}. ${formatBoundaries(inn2)}.`;
    }
    return `${formatBoundaries(inn1)}.`;
  }

  // 11. Fall of wickets / wickets / dismissals
  if (/\b(?:fall\s+of\s+wickets?|fow|who\s+got\s+out|dismissals?|wickets?)\b/.test(q)) {
    if (activeInn.fallOfWickets.length === 0) {
      return `No wickets have fallen yet in innings ${activeInn.inningsNumber} (${formatScoreLine(activeInn)}).`;
    }
    const list = activeInn.fallOfWickets
      .map((w) => `${w.score} ${w.batter} (${w.dismissal}, ${w.overLabel})`)
      .join('; ');
    return `${activeInn.battingTeam} have lost ${activeInn.wickets} ${activeInn.wickets === 1 ? 'wicket' : 'wickets'}: ${list}.`;
  }

  // 12. Current batters / crease / striker / non-striker
  if (/\b(?:batting\s+now|currently\s+batting|on\s+strike|at\s+the\s+crease|crease|non[\s-]?striker|striker|batters?|batsm[ae]n)\b/.test(q)) {
    if (stats.status === 'completed') {
      return `The match is completed. ${stats.result}.`;
    }
    const describe = (name) => {
      const row = activeInn.batting.find((b) => b.name === name);
      if (!row) return name;
      return `${name} ${row.runs} (${row.balls})`;
    };
    return `At the crease for ${activeInn.battingTeam}: ${describe(stats.striker)}* and ${describe(stats.nonStriker)}.`;
  }

  // 13. Current bowler / bowling now
  if (/\b(?:bowling\s+now|currently\s+bowling|current\s+bowler|who\s+is\s+bowling|bowler)\b/.test(q)) {
    if (stats.status === 'completed') {
      return `The match is completed. ${stats.result}.`;
    }
    const row = activeInn.bowling.find((bw) => bw.name === stats.bowler);
    if (!row) {
      return `Current bowler is ${stats.bowler}.`;
    }
    return `Current bowler is ${row.name}: ${row.wickets}/${row.runsConceded} in ${row.overs} overs (econ ${row.economy}).`;
  }

  // 14. Last ball / recent balls
  if (/\b(?:last\s+ball|latest\s+ball|latest\s+delivery|last\s+delivery|recent\s+balls?|previous\s+ball)\b/.test(q)) {
    const last = stats.recentBalls[stats.recentBalls.length - 1];
    if (!last) {
      return 'No deliveries have been bowled yet.';
    }
    return `Last ball (${last.overLabel}): ${last.bowler} to ${last.batter} — ${last.description}. Score: ${last.scoreAfter.runs}/${last.scoreAfter.wickets} (${last.scoreAfter.overs}).`;
  }

  // 15. Current score / run rate / overs / status
  // Checked before generic team/squad lookup so "How many runs did our team score?" returns the score
  if (/\b(?:score|run\s+rate|crr|overs?|status|how\s+many\s+runs|summary|match\s+update)\b/.test(q)) {
    const parts = [formatScoreLine(inn1)];
    if (inn2Started) {
      parts.push(formatScoreLine(inn2));
    }
    if (stats.status === 'completed' && stats.result) {
      parts.push(stats.result);
    } else if (stats.chase) {
      parts.push(
        `Target ${stats.chase.target} (need ${stats.chase.runsNeeded} off ${stats.chase.ballsRemaining} balls)`
      );
    }
    return `${parts.join('. ')}.`;
  }

  // 16. Teams / squad / lineups / players
  if (/\b(?:teams?|squads?|lineups?|playing\s+xi|players?|plays?\s+for)\b/.test(q)) {
    const targetTeams = requestedTeam ? [requestedTeam] : stats.teams;
    return targetTeams
      .map((t) => `${t.name} (${t.shortName}): ${t.players.join(', ')}`)
      .join(' | ');
  }

  return REFUSAL_MESSAGE;
}
