// ai.js — the Lantern Golds' skip: reads the house and calls a shot.
// One job: choose draw, guard or takeout, with line, weight, turn and sweep plan.

import {
  SHEET, ICE_FRICTION, drawSpeedFor, weightForSpeed, isFreeGuard, isInHouse,
} from './physics.js';
import { distanceToButton, houseStonesByDistance, STONES_PER_TEAM } from './score.js';

function jitter(amount) {
  // Bell-ish error: club curlers miss by a little, rarely by a lot.
  return (Math.random() + Math.random() - 1) * amount;
}

/** Turn a target point and a desired arrival into angle + weight + spin. */
function shotAt(targetX, targetY, arriveSpeed, spin, label, sweep) {
  const dx = targetX - SHEET.hackX;
  const dy = targetY - SHEET.centreY;
  const distance = Math.hypot(dx, dy);
  // Arrive with speed to spare (takeouts) or die on the spot (draws/guards).
  const launch = Math.sqrt(arriveSpeed * arriveSpeed + 2 * ICE_FRICTION * distance);
  // Aim off against the curl: the stone bends back toward the target late.
  const curlAllowance = spin * 0.038 * Math.min(1, distance / 560);
  return {
    angle: Math.atan2(dy, dx) - curlAllowance + jitter(0.0075),
    weight: Math.max(4, Math.min(98, weightForSpeed(launch) + jitter(2.4))),
    spin,
    label,
    sweep,
  };
}

function guardInFrontOf(stones, stone) {
  return stones.some((s) => s.team === stone.team && isFreeGuard(s)
    && Math.abs(s.y - stone.y) < 46 && s.x < stone.x - 60);
}

/**
 * The skip's decision, in the order a real skip thinks:
 *  1. Opponent counting late -> take their shot stone out.
 *  2. We are counting -> guard it.
 *  3. A guard of ours stands -> draw in behind it.
 *  4. Early stones -> set a corner guard and build the end.
 *  5. Otherwise draw to the button, shaded to the open side.
 */
export function chooseAiShot(state) {
  const stones = state.stones;
  const thrownTotal = state.thrown.you + state.thrown.ai;
  const aiLeft = STONES_PER_TEAM - state.thrown.ai;
  const ranked = houseStonesByDistance(stones);
  const best = ranked[0];
  const spin = Math.random() < 0.5 ? -0.85 : 0.85;

  if (best && best.team === 'you' && thrownTotal >= 5) {
    // Takeout: arrive hot enough to clear the house, roll toward centre.
    return shotAt(best.x, best.y, 168, spin, 'TAKEOUT — clear the shot stone', false);
  }
  if (best && best.team === 'ai' && !guardInFrontOf(stones, best) && aiLeft > 1) {
    const guardY = best.y + (best.y > SHEET.centreY ? -8 : 8);
    return shotAt(566, guardY, 0, spin, 'GUARD — protect the counting stone', true);
  }
  const ownGuard = stones.find((s) => s.team === 'ai' && isFreeGuard(s));
  if (ownGuard && thrownTotal >= 4) {
    return shotAt(SHEET.buttonX - 26, ownGuard.y + jitter(14), 0, -Math.sign(ownGuard.y - SHEET.centreY || 1) * 0.9,
      'DRAW behind the guard', true);
  }
  if (thrownTotal < 4 && !stones.some((s) => s.team === 'ai' && isInHouse(s))) {
    const side = state.end % 2 === 0 ? 1 : -1;
    return shotAt(548, SHEET.centreY + side * 96, 0, side * 0.8,
      'CORNER GUARD — build the end', true);
  }
  if (best && best.team === 'you') {
    // Early and they count: draw closer rather than blast the house open.
    const shade = best.y > SHEET.centreY ? -44 : 44;
    return shotAt(SHEET.buttonX - 12, SHEET.centreY + shade, 0, spin,
      'DRAW — out-count them', true);
  }
  const openSide = ranked.length && ranked[0].y > SHEET.centreY ? -1 : 1;
  return shotAt(SHEET.buttonX - 8, SHEET.centreY + openSide * 30, 0, spin,
    aiLeft === 1 ? 'HAMMER DRAW for the end' : 'DRAW to the four-foot', true);
}

/** Should the AI sweepers work this stone? On draws, when it runs light. */
export function aiWantsSweep(stone, shot) {
  if (!shot || !shot.sweep) return false;
  const speed = Math.hypot(stone.vx, stone.vy);
  return stone.x > SHEET.hogX - 60 && speed < 210;
}

export { distanceToButton, drawSpeedFor };
