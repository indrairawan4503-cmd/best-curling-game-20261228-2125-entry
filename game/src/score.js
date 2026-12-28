// score.js — ends, hammer and counting stones: the rules of who scores.
// One job: turn a resting sheet of stones into points and next-end hammer.

import { SHEET, isInHouse } from './physics.js';

export const ENDS_IN_MATCH = 4;
export const STONES_PER_TEAM = 8;
export const TEAMS = {
  you: { name: 'YOU', club: 'Ember Reds', colour: '#c73e2e', dark: '#8e271b' },
  ai: { name: 'LANTERN', club: 'Lantern Golds', colour: '#e8a91c', dark: '#a9760d' },
};

export function otherTeam(team) {
  return team === 'you' ? 'ai' : 'you';
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.buttonX, stone.y - SHEET.buttonY);
}

/** Stones in the house, closest first — the order the measure is read in. */
export function houseStonesByDistance(stones) {
  return stones.filter(isInHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
}

/**
 * Score a finished end: only one team scores, one point for each of its
 * stones closer to the button than the opponent's best. No stones in the
 * house (or an exact tie at the top) is a blank end.
 */
export function scoreEnd(stones) {
  const ranked = houseStonesByDistance(stones);
  if (ranked.length === 0) return { team: null, points: 0, counting: [], blank: true };
  const best = ranked[0];
  const rivalBest = ranked.find((s) => s.team !== best.team);
  const counting = ranked.filter(
    (s) => s.team === best.team && (!rivalBest || distanceToButton(s) < distanceToButton(rivalBest)),
  );
  return { team: best.team, points: counting.length, counting, blank: false };
}

/** Who is counting right now, mid-end — what the scoreboard chip announces. */
export function countingNow(stones) {
  const result = scoreEnd(stones);
  if (result.blank) return { team: null, points: 0 };
  return { team: result.team, points: result.points };
}

/**
 * Hammer for the next end: it passes to the team that did NOT score, so the
 * scorer must defend without last stone. A blank end keeps the hammer —
 * the whole point of blanking on purpose.
 */
export function nextHammer(scoredTeam, currentHammer) {
  if (!scoredTeam) return currentHammer;
  return otherTeam(scoredTeam);
}

/** First thrower of an end is the team without hammer; then they alternate. */
export function teamToThrow(hammer, stonesThrownTotal) {
  const first = otherTeam(hammer);
  return stonesThrownTotal % 2 === 0 ? first : hammer;
}

export function matchTotals(scores) {
  return {
    you: scores.you.reduce((sum, n) => sum + n, 0),
    ai: scores.ai.reduce((sum, n) => sum + n, 0),
  };
}

export function matchWinner(scores) {
  const totals = matchTotals(scores);
  if (totals.you === totals.ai) return null;
  return totals.you > totals.ai ? 'you' : 'ai';
}

/** A one-line story for a finished end, in clubhouse language. */
export function endStory(result, endNumber) {
  if (result.blank) return `End ${endNumber} blanked — hammer stays put.`;
  const who = result.team === 'you' ? 'You score' : 'Lantern scores';
  const steal = result.points >= 3 ? ' A crooked number!' : '';
  return `${who} ${result.points} in end ${endNumber}.${steal}`;
}
