function pickTemplate(templates, seq) {
  const index = Math.abs(Math.floor(Number(seq) || 0)) % templates.length;
  return templates[index];
}

function formatMilestone(ball) {
  const score = ball?.scoreAfter;
  if (!score) {
    return '';
  }
  const summary = `${score.runs}/${score.wickets} (${score.overs})`;
  if (ball.matchCompleted) {
    return ` Match ends at ${summary}.`;
  }
  if (ball.inningsCompleted) {
    return ` Innings ends at ${summary}.`;
  }
  if (ball.overCompleted) {
    return ` End of over: ${summary}.`;
  }
  return '';
}

/**
 * Deterministic single-line broadcast commentary built strictly from one ball's fields.
 * Pure and repeatable (uses ball.seq % templates.length) with zero invented details.
 */
export function buildFallbackCommentary(ball) {
  const batter = ball.batter || 'Batter';
  const bowler = ball.bowler || 'Bowler';
  const overLabel = ball.overLabel || '';
  const runsOffBat = Number(ball.runsOffBat || 0);
  const extraRuns = Number(ball.extraRuns || 0);
  const totalRuns = Number(ball.runs ?? runsOffBat + extraRuns);
  const extraType = ball.extraType || 'none';
  const dismissalType =
    ball.dismissalType === 'runout' ? 'run out' : ball.dismissalType || 'out';

  let line;

  if (ball.isWicket) {
    line = pickTemplate(
      [
        `OUT! ${batter} departs (${dismissalType}) off ${bowler} at ${overLabel}!`,
        `WICKET! ${bowler} strikes at ${overLabel}, ${batter} out (${dismissalType})!`,
        `Breakthrough at ${overLabel}: ${batter} dismissed (${dismissalType}) off ${bowler}!`,
      ],
      ball.seq
    );
  } else if (extraType === 'wide') {
    line = pickTemplate(
      [
        `${overLabel}: Wide from ${bowler}, ${extraRuns} extra run added.`,
        `${overLabel}: ${bowler} bowls wide; ${extraRuns} extra and re-bowl.`,
      ],
      ball.seq
    );
  } else if (extraType === 'noball') {
    if (runsOffBat > 0) {
      line = pickTemplate(
        [
          `${overLabel}: No-ball from ${bowler}! ${batter} takes ${runsOffBat} (${totalRuns} total).`,
          `${overLabel}: ${bowler} oversteps, ${batter} scores ${runsOffBat} (${totalRuns} total)!`,
        ],
        ball.seq
      );
    } else {
      line = pickTemplate(
        [
          `${overLabel}: No-ball called on ${bowler}, ${extraRuns} extra run added.`,
          `${overLabel}: ${bowler} oversteps; ${extraRuns} extra and delivery re-bowled.`,
        ],
        ball.seq
      );
    }
  } else if (runsOffBat === 6) {
    line = pickTemplate(
      [
        `${overLabel}: MASSIVE SIX! ${batter} sends ${bowler} over the rope!`,
        `${overLabel}: Cleared! ${batter} hammers ${bowler} for six!`,
        `${overLabel}: Pure timing! ${batter} launches ${bowler} for six!`,
      ],
      ball.seq
    );
  } else if (runsOffBat === 4) {
    line = pickTemplate(
      [
        `${overLabel}: FOUR! ${batter} punches ${bowler} to the boundary!`,
        `${overLabel}: Cracking shot! ${batter} beats the rope off ${bowler}!`,
        `${overLabel}: Boundary! ${batter} drives ${bowler} away for four!`,
      ],
      ball.seq
    );
  } else if (runsOffBat === 3) {
    line = pickTemplate(
      [
        `${overLabel}: Three runs taken as ${batter} works ${bowler} into space.`,
        `${overLabel}: Crisp running — ${batter} adds 3 off ${bowler}.`,
      ],
      ball.seq
    );
  } else if (runsOffBat === 2) {
    line = pickTemplate(
      [
        `${overLabel}: Good running, ${batter} picks up 2 off ${bowler}.`,
        `${overLabel}: Placed nicely by ${batter}, two more off ${bowler}.`,
      ],
      ball.seq
    );
  } else if (runsOffBat === 1) {
    line = pickTemplate(
      [
        `${overLabel}: ${batter} pushes ${bowler} for a single.`,
        `${overLabel}: Strike rotated — 1 run to ${batter} off ${bowler}.`,
      ],
      ball.seq
    );
  } else {
    line = pickTemplate(
      [
        `${overLabel}: Dot ball, tight bowling from ${bowler} to ${batter}.`,
        `${overLabel}: No run — ${bowler} keeps ${batter} quiet.`,
        `${overLabel}: Solid line from ${bowler}, dot ball to ${batter}.`,
      ],
      ball.seq
    );
  }

  return `${line}${formatMilestone(ball)}`;
}
