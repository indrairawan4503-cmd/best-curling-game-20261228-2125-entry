// main.js — match flow: turns, delivery, sweeping, ends and screenshot scenes.
// One job: orchestrate physics, AI, scoring, input and rendering into a game.

import {
  SHEET, makeStone, speedForWeight, stepAllStones, anyStoneMoving,
  isOutOfPlay, isFreeGuard, weightLabel,
} from './physics.js';
import {
  ENDS_IN_MATCH, STONES_PER_TEAM, otherTeam, scoreEnd, nextHammer,
  teamToThrow, matchWinner, matchTotals, endStory,
} from './score.js';
import { chooseAiShot, aiWantsSweep } from './ai.js';
import { attachInput } from './input.js';
import { drawScene, VIEW_W, VIEW_H } from './render.js';

const canvas = document.getElementById('rink');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

function freshMatch() {
  return {
    mode: 'aim',                 // aim | aiThink | slide | endScore | matchEnd
    stones: [],
    end: 1,
    scores: { you: [], ai: [] },
    hammer: 'you',               // you throw last in end 1 — use it well
    thrown: { you: 0, ai: 0 },
    turn: 'you',
    aimAngle: -0.035,
    weight: 47,
    spin: 1,
    sweeping: false,
    sweepHeld: false,
    trail: [],
    activeStone: null,
    activeShot: null,
    preShot: [],
    shotNumber: 0,
    message: 'End 1 — you hold the hammer. Aim, set weight, click to deliver.',
    banner: null,
    showHelp: false,
    countingHighlight: [],
    thinkUntil: 0,
    frozen: false,
  };
}

let state = freshMatch();
state.turn = teamToThrow(state.hammer, 0);
if (state.turn === 'ai') beginAiTurn();

function snapshotStones() {
  return state.stones.map((s) => ({ ...s }));
}

function deliver(team, shot) {
  state.preShot = snapshotStones();
  state.shotNumber = state.thrown.you + state.thrown.ai + 1;
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  const speed = speedForWeight(shot.weight);
  stone.vx = Math.cos(shot.angle) * speed;
  stone.vy = Math.sin(shot.angle) * speed;
  stone.spin = shot.spin;
  stone.moving = true;
  stone.delivered = true;
  state.stones.push(stone);
  state.activeStone = stone;
  state.activeShot = shot;
  state.thrown[team] += 1;
  state.trail = [];
  state.mode = 'slide';
  state.banner = null;
  state.countingHighlight = [];
  const who = team === 'you' ? 'Your stone' : 'Lantern stone';
  state.message = `${who} away — ${shot.label}. ${team === 'you' ? 'HOLD mouse / SPACE to sweep!' : ''}`;
}

function beginAiTurn() {
  state.mode = 'aiThink';
  state.thinkUntil = performance.now() + 950;
  state.message = 'Lantern skip is reading the house…';
}

function settleShot() {
  const shooter = state.activeStone;
  const team = shooter.team;
  let note = '';
  // Free-guard rule: before the sixth stone, an opponent guard knocked out
  // of play is restored and the shooter is removed instead.
  const guardKnockedOut = state.preShot.find((before) => {
    if (before.team === team || !isFreeGuard(before) || state.shotNumber > 5) return false;
    const now = state.stones.find((s) => s.id === before.id);
    return !now || isOutOfPlay(now);
  });
  if (guardKnockedOut) {
    state.stones = state.stones.filter((s) => s.id !== shooter.id && s.id !== guardKnockedOut.id);
    const restored = makeStone(guardKnockedOut.team, guardKnockedOut.x, guardKnockedOut.y);
    restored.id = guardKnockedOut.id;
    state.stones.push(restored);
    note = 'Free guard! It is restored and the shooter is removed.';
  }
  // Hog line: a delivered stone that never crossed and touched nothing goes.
  const touched = state.preShot.some((before) => {
    const now = state.stones.find((s) => s.id === before.id);
    return now && Math.hypot(now.x - before.x, now.y - before.y) > 2;
  });
  if (shooter.x < SHEET.hogX && !touched && state.stones.includes(shooter)) {
    state.stones = state.stones.filter((s) => s.id !== shooter.id);
    note = 'Short of the hog line — stone removed.';
  }
  state.stones = state.stones.filter((s) => !isOutOfPlay(s));
  for (const stone of state.stones) { stone.vx = 0; stone.vy = 0; stone.moving = false; stone.delivered = false; }
  state.activeStone = null;
  state.sweeping = false;

  const thrownTotal = state.thrown.you + state.thrown.ai;
  if (thrownTotal >= STONES_PER_TEAM * 2) { finishEnd(note); return; }
  state.turn = teamToThrow(state.hammer, thrownTotal);
  if (state.turn === 'ai') {
    if (note) state.message = note;
    beginAiTurn();
    if (note) state.message = `${note} Lantern to throw.`;
  } else {
    state.mode = 'aim';
    state.aimAngle = -0.035 * state.spin;
    const left = STONES_PER_TEAM - state.thrown.you;
    state.message = note || `Your stone — ${left} left this end. ${state.thrown.you === STONES_PER_TEAM - 1 && state.hammer === 'you' ? 'HAMMER stone!' : 'Call it: guard, draw or takeout.'}`;
  }
}

function finishEnd(note) {
  const result = scoreEnd(state.stones);
  state.scores.you.push(result.team === 'you' ? result.points : 0);
  state.scores.ai.push(result.team === 'ai' ? result.points : 0);
  state.countingHighlight = result.counting;
  const totals = matchTotals(state.scores);
  const finishedEnd = state.end;
  state.hammer = nextHammer(result.team, state.hammer);
  if (finishedEnd >= ENDS_IN_MATCH) {
    state.mode = 'matchEnd';
    const winner = matchWinner(state.scores);
    state.banner = {
      title: winner === 'you' ? 'YOU WIN THE MATCH' : winner === 'ai' ? 'LANTERN TAKES THE MATCH' : 'A DRAWN MATCH',
      subtitle: `Final ${totals.you} – ${totals.ai} over ${ENDS_IN_MATCH} ends · press R to play again`,
    };
    state.message = endStory(result, finishedEnd);
    return;
  }
  state.mode = 'endScore';
  state.banner = {
    title: result.blank ? `END ${finishedEnd} BLANKED` : result.team === 'you' ? `YOU SCORE ${result.points}` : `LANTERN SCORES ${result.points}`,
    subtitle: `Score ${totals.you} – ${totals.ai} · hammer to ${state.hammer === 'you' ? 'YOU' : 'LANTERN'} · click for end ${finishedEnd + 1}`,
  };
  state.message = note || endStory(result, finishedEnd);
}

function startNextEnd() {
  state.end += 1;
  state.stones = [];
  state.thrown = { you: 0, ai: 0 };
  state.trail = [];
  state.banner = null;
  state.countingHighlight = [];
  state.turn = teamToThrow(state.hammer, 0);
  state.message = `End ${state.end} — ${state.hammer === 'you' ? 'you hold' : 'Lantern holds'} the hammer.`;
  if (state.turn === 'ai') beginAiTurn();
  else state.mode = 'aim';
}

function update(dt, now) {
  if (state.frozen) return;
  if (state.mode === 'aiThink' && now >= state.thinkUntil) {
    const shot = chooseAiShot(state);
    state.weight = shot.weight;
    state.spin = shot.spin;
    deliver('ai', shot);
    return;
  }
  if (state.mode !== 'slide') return;
  const stone = state.activeStone;
  state.sweeping = stone && stone.team === 'you'
    ? state.sweepHeld
    : stone ? aiWantsSweep(stone, state.activeShot) : false;
  if (state.sweeping && stone) {
    const last = state.trail[state.trail.length - 1];
    if (!last || Math.hypot(stone.x - last.x, stone.y - last.y) > 9) {
      state.trail.push({ x: stone.x, y: stone.y });
    }
  }
  stepAllStones(state.stones, dt, state.sweeping ? stone : null);
  if (!anyStoneMoving(state.stones)) settleShot();
}

// ---- input wiring -------------------------------------------------------
const input = attachInput(canvas, {
  aimAt(x, y) {
    if (state.mode !== 'aim' || state.turn !== 'you') return;
    const angle = Math.atan2(y - SHEET.centreY, Math.max(60, x - SHEET.hackX));
    state.aimAngle = Math.max(-0.24, Math.min(0.24, angle));
  },
  nudgeAim(da) { state.aimAngle = Math.max(-0.24, Math.min(0.24, state.aimAngle + da)); },
  nudgeWeight(dw) {
    if (state.mode === 'aim') state.weight = Math.max(0, Math.min(100, state.weight + dw));
  },
  setSpin(spin) { if (state.mode === 'aim') state.spin = spin; },
  press() {
    if (state.mode === 'aim' && state.turn === 'you') {
      deliver('you', {
        angle: state.aimAngle, weight: state.weight, spin: state.spin,
        label: weightLabel(state.weight), sweep: true,
      });
      state.sweepHeld = false; // the delivering click is not a sweep
    } else if (state.mode === 'slide') {
      state.sweepHeld = true;
    } else if (state.mode === 'endScore') {
      startNextEnd();
    } else if (state.mode === 'matchEnd') {
      state = freshMatch();
      state.turn = teamToThrow(state.hammer, 0);
    }
  },
  release() { state.sweepHeld = false; },
  restart() {
    state = freshMatch();
    state.turn = teamToThrow(state.hammer, 0);
    if (state.turn === 'ai') beginAiTurn();
  },
  toggleHelp() { state.showHelp = !state.showHelp; },
  confirm() {
    if (state.mode === 'endScore') startNextEnd();
    else if (state.mode === 'aim' && state.turn === 'you') {
      deliver('you', { angle: state.aimAngle, weight: state.weight, spin: state.spin, label: weightLabel(state.weight), sweep: true });
    }
  },
});

// ---- screenshot scenes (?shot=cover|aim|sweep|score) -------------------
function placeStone(team, x, y, angle = 0.4) {
  const stone = makeStone(team, x, y);
  stone.angle = angle;
  state.stones.push(stone);
  return stone;
}

function applyShotPreset(name) {
  state = freshMatch();
  state.frozen = true;
  if (name === 'cover' || name === 'sweep') {
    state.end = 3;
    state.scores = { you: [2, 0], ai: [0, 2] };
    state.hammer = 'you';
    state.thrown = { you: 6, ai: 5 };
    state.turn = 'you';
    state.mode = 'slide';
    state.weight = 52;
    state.spin = 1;
    placeStone('ai', 566, 322, 0.9);          // Lantern guard
    placeStone('you', 606, 478, 2.1);         // your corner guard
    placeStone('you', 724, 378, 0.3);         // shot stone near button
    placeStone('ai', 786, 432, 1.4);          // counting second
    placeStone('you', 688, 462, 2.8);
    placeStone('ai', 842, 348, 0.7);
    placeStone('you', 818, 468, 1.9);
    placeStone('ai', 650, 300, 2.4);
    const runner = placeStone('you', name === 'cover' ? 636 : 668, name === 'cover' ? 398 : 392, 0.8);
    runner.vx = 150; runner.vy = 26; runner.spin = 1; runner.moving = true; runner.delivered = true;
    state.activeStone = runner;
    state.sweeping = true;
    if (name === 'sweep') {
      // Final end, hammer against you: this draw must count or the match goes.
      state.end = 4;
      state.scores = { you: [2, 0, 1], ai: [0, 2, 0] };
      state.hammer = 'ai';
      state.thrown = { you: 7, ai: 7 };
      state.weight = 41;
    }
    state.trail = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      const x = 252 + t * (runner.x - 252);
      const y = 330 + Math.sin(t * Math.PI * 0.72) * 62 + t * 26;
      state.trail.push({ x, y });
    }
    state.message = name === 'cover'
      ? 'End 3 · hammer YOU · your draw curling in — sweepers on it!'
      : 'SWEEPING: friction cut, curl straightened, stone carries to the button';
  } else if (name === 'aim') {
    state.end = 2;
    state.scores = { you: [0], ai: [2] };
    state.hammer = 'you';
    state.thrown = { you: 3, ai: 4 };
    state.turn = 'you';
    state.mode = 'aim';
    state.aimAngle = -0.08;
    state.weight = 44;
    state.spin = 1;
    placeStone('ai', 574, 356, 0.9);
    placeStone('you', 612, 470, 2.0);
    placeStone('ai', 766, 438, 1.2);
    placeStone('you', 706, 330, 2.6);
    placeStone('ai', 648, 300, 0.5);
    state.message = 'Aim the broom · W/S weight · Q/E turn · click to deliver the draw';
  } else if (name === 'score') {
    state.end = 2;
    state.scores = { you: [0, 2], ai: [2, 0] };
    state.hammer = 'ai';
    state.thrown = { you: 8, ai: 8 };
    state.turn = 'ai';
    state.mode = 'endScore';
    placeStone('you', 730, 392, 0.3);
    placeStone('you', 768, 428, 1.7);
    placeStone('ai', 812, 372, 0.8);
    placeStone('ai', 676, 462, 2.2);
    placeStone('you', 574, 330, 1.1);
    placeStone('ai', 610, 486, 2.9);
    const result = scoreEnd(state.stones);
    state.countingHighlight = result.counting;
    state.banner = {
      title: 'YOU SCORE 2',
      subtitle: 'Score 2 – 2 · hammer passes to LANTERN · click for end 3',
    };
    state.message = 'End 2 measured: two red stones count, gold is third.';
  }
}

const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) applyShotPreset(shotName);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;
  input.pollHeldKeys();
  update(dt, now);
  drawScene(ctx, state, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

export { freshMatch, deliver, settleShot, finishEnd, startNextEnd, otherTeam };
