// physics.js — sheet geometry, stone motion, curl, sweeping and collisions.
// One job: how stones move. It knows nothing about turns, scoring or drawing.

export const SHEET = {
  left: 84, right: 928, top: 118, bottom: 692,
  hackX: 158, centreY: 405,
  hogX: 338, teeX: 742, backX: 902,
  buttonX: 742, buttonY: 405,
  houseOuter: 152, houseMid: 102, houseInner: 52, buttonR: 17,
};
export const STONE_R = 19;
export const ICE_FRICTION = 54;        // px/s^2 of plain deceleration on pebbled ice
export const SWEPT_FRICTION = 0.52;    // sweeping melts a film: friction multiplier
export const SWEPT_CURL = 0.32;        // ...and the line straightens by this much
export const RESTITUTION = 0.93;       // granite on granite is lively, not billiard-perfect
export const STOP_SPEED = 4.5;         // below this a stone is at rest

/** Weight dial 0..100 -> delivery speed. The meter the player sets IS this number. */
export function speedForWeight(weight) {
  return 132 + weight * 2.72;
}
export function weightForSpeed(speed) {
  return (speed - 132) / 2.72;
}
/** The call a weight makes, in the language skips actually use. */
export function weightLabel(weight) {
  if (weight < 26) return 'GUARD weight';
  if (weight < 58) return 'DRAW weight';
  if (weight < 74) return 'HIT-AND-ROLL weight';
  return 'TAKEOUT weight';
}
/** Speed a stone needs at delivery to stop after travelling `distance` unswept. */
export function drawSpeedFor(distance) {
  return Math.sqrt(2 * ICE_FRICTION * Math.max(0, distance));
}

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, spin: 0, angle: 0,
    moving: false, delivered: false, id: Math.random().toString(36).slice(2, 8),
  };
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

/**
 * Lateral curl acceleration. A rotating stone curls toward its spin, gently
 * at delivery speed and ever harder as it slows — which is why draws bend
 * late and takeouts run almost straight. spin is -1..1 (out-turn..in-turn).
 */
export function curlAcceleration(stone, sweeping) {
  const speed = stoneSpeed(stone);
  if (speed < 1) return 0;
  const lateBite = 118 / (speed + 74);            // grows as the stone dies
  const base = stone.spin * 15.5 * lateBite;
  return sweeping ? base * SWEPT_CURL : base;
}

/** Advance one stone by dt. Sweeping only helps the stone being swept. */
export function stepStone(stone, dt, sweeping) {
  const speed = stoneSpeed(stone);
  if (speed <= 0) { stone.moving = false; return; }
  const ux = stone.vx / speed, uy = stone.vy / speed;
  // Curl acts across the line of travel, toward the spin side.
  const curl = curlAcceleration(stone, sweeping);
  stone.vx += -uy * curl * dt;
  stone.vy += ux * curl * dt;
  // Friction opposes travel; a swept path is slicker, so the stone runs farther.
  const friction = ICE_FRICTION * (sweeping ? SWEPT_FRICTION : 1);
  const next = Math.max(0, stoneSpeed(stone) - friction * dt);
  if (next <= STOP_SPEED && !stone.delivered) { stone.vx = 0; stone.vy = 0; stone.moving = false; return; }
  const now = stoneSpeed(stone) || 1;
  stone.vx = (stone.vx / now) * next;
  stone.vy = (stone.vy / now) * next;
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  stone.angle += stone.spin * dt * 1.7 + dt * 0.12; // handle visibly rotates
  stone.moving = next > 0;
  if (next === 0) stone.moving = false;
}

/**
 * Elastic collision of two equal granite stones: they exchange the velocity
 * component along the line of centres (scaled by restitution), keep the
 * tangential part, and are nudged apart so they never interpenetrate.
 * Returns true when a hit happened, so callers can note the takeout.
 */
export function collideStones(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = STONE_R * 2;
  if (dist === 0 || dist >= min) return false;
  const nx = dx / dist, ny = dy / dist;
  const overlap = (min - dist) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  const aNormal = a.vx * nx + a.vy * ny;
  const bNormal = b.vx * nx + b.vy * ny;
  if (aNormal - bNormal <= 0) return false; // already separating
  const impulse = (aNormal - bNormal) * RESTITUTION;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  b.spin = a.spin * 0.35;                  // a struck stone takes a little turn
  a.moving = stoneSpeed(a) > STOP_SPEED;
  b.moving = stoneSpeed(b) > STOP_SPEED;
  if (!b.moving) { b.vx = 0; b.vy = 0; }
  return true;
}

/** Step every stone with substeps so fast takeouts cannot tunnel through. */
export function stepAllStones(stones, dt, sweptStone) {
  const sub = 4;
  const hits = [];
  for (let s = 0; s < sub; s++) {
    for (const stone of stones) {
      if (stoneSpeed(stone) > 0) stepStone(stone, dt / sub, stone === sweptStone);
    }
    for (let i = 0; i < stones.length; i++) {
      for (let j = i + 1; j < stones.length; j++) {
        if (collideStones(stones[i], stones[j])) hits.push([stones[i], stones[j]]);
      }
    }
  }
  return hits;
}

export function anyStoneMoving(stones) {
  return stones.some((s) => stoneSpeed(s) > STOP_SPEED);
}

/** Fully past a boundary (side, back line) means out of play. */
export function isOutOfPlay(stone) {
  return stone.y - STONE_R < SHEET.top - 6 || stone.y + STONE_R > SHEET.bottom + 6
    || stone.x - STONE_R > SHEET.backX + 14;
}

/** In the house: any part of the stone touches the outer ring. */
export function isInHouse(stone) {
  return Math.hypot(stone.x - SHEET.buttonX, stone.y - SHEET.buttonY) <= SHEET.houseOuter + STONE_R;
}

/** Between hog line and tee, outside the house: the free-guard zone. */
export function isFreeGuard(stone) {
  return stone.x > SHEET.hogX && stone.x < SHEET.teeX && !isInHouse(stone)
    && Math.abs(stone.y - SHEET.centreY) < SHEET.houseOuter;
}

/**
 * The dotted line the skip sees while aiming: the same friction and curl the
 * real stone will feel, simulated ahead with no collisions and no sweeping.
 * If the dots end on the button, a clean draw ends on the button.
 */
export function predictPath(angle, weight, spin) {
  const ghost = makeStone('you', SHEET.hackX, SHEET.centreY);
  const speed = speedForWeight(weight);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin;
  ghost.delivered = true;
  const points = [{ x: ghost.x, y: ghost.y }];
  for (let i = 0; i < 900 && stoneSpeed(ghost) > STOP_SPEED; i++) {
    stepStone(ghost, 1 / 60, false);
    if (i % 7 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (ghost.x > SHEET.right + 30) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return points;
}
