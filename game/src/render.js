// render.js — the lantern-lit club rink, drawn top-down on Canvas 2D.
// One job: paint the sheet, house, stones, brush trail, aim and scoreboard.

import { SHEET, STONE_R, predictPath, weightLabel } from './physics.js';
import { TEAMS, ENDS_IN_MATCH, STONES_PER_TEAM, matchTotals, countingNow } from './score.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
const INK = '#2b1d12';
const CREAM = '#f7ecd4';

// Deterministic pebble speckle so the ice looks the same every frame.
const PEBBLES = Array.from({ length: 420 }, (_, i) => {
  const seed = Math.sin(i * 127.1) * 43758.5453;
  const seed2 = Math.sin(i * 311.7) * 12543.123;
  return {
    x: SHEET.left + 14 + (seed - Math.floor(seed)) * (SHEET.right - SHEET.left - 28),
    y: SHEET.top + 12 + (seed2 - Math.floor(seed2)) * (SHEET.bottom - SHEET.top - 24),
    r: 1 + ((i * 7) % 3) * 0.7,
  };
});

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, colour, align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function drawLanternClub(ctx, time) {
  const wall = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  wall.addColorStop(0, '#241611');
  wall.addColorStop(0.55, '#3a2417');
  wall.addColorStop(1, '#1d110a');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Wooden boards around the sheet.
  ctx.fillStyle = '#5a3a20';
  roundRect(ctx, 56, 92, 900, 632, 18); ctx.fill();
  ctx.fillStyle = '#6d4726';
  roundRect(ctx, 64, 100, 884, 616, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(43,29,18,0.55)';
  ctx.lineWidth = 2;
  for (let x = 120; x < 940; x += 74) {
    ctx.beginPath(); ctx.moveTo(x, 102); ctx.lineTo(x, 714); ctx.stroke();
  }
  drawHangingLanterns(ctx, time);
  text(ctx, 'THE LANTERN SHEET', 84, 46, 34, '#f3d9a4', 'left', 800);
  text(ctx, 'a curling club by lamplight · 4 ends · 8 stones a side', 86, 76, 16, '#cbb086', 'left', 400);
}

function drawHangingLanterns(ctx, time) {
  const spots = [470, 640, 810, 1010, 1170];
  spots.forEach((x, i) => {
    const sway = Math.sin(time * 0.7 + i * 1.7) * 4;
    const y = 40 + (i % 2) * 10;
    ctx.strokeStyle = 'rgba(20,12,6,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + sway, y - 16); ctx.stroke();
    const glow = ctx.createRadialGradient(x + sway, y, 2, x + sway, y, 66);
    glow.addColorStop(0, 'rgba(255,196,92,0.55)');
    glow.addColorStop(1, 'rgba(255,196,92,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x + sway, y, 66, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2e1c0e';
    roundRect(ctx, x + sway - 13, y - 18, 26, 38, 7); ctx.fill();
    ctx.fillStyle = '#ffca6a';
    roundRect(ctx, x + sway - 8, y - 12, 16, 26, 5); ctx.fill();
    ctx.fillStyle = '#fff0c4';
    ctx.beginPath(); ctx.arc(x + sway, y + 1, 4.5, 0, Math.PI * 2); ctx.fill();
  });
}

export function drawSheet(ctx) {
  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, '#dceef2');
  ice.addColorStop(0.5, '#eef7f4');
  ice.addColorStop(1, '#d4e8ee');
  ctx.fillStyle = ice;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.fill();
  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.clip();
  ctx.fillStyle = 'rgba(140,175,190,0.35)';
  for (const p of PEBBLES) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
  // Warm lamplight pools on the ice.
  for (const x of [300, 560, 800]) {
    const pool = ctx.createRadialGradient(x, 300, 10, x, 300, 300);
    pool.addColorStop(0, 'rgba(255,205,120,0.16)');
    pool.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  }
  drawHouse(ctx);
  drawSheetLines(ctx);
  ctx.restore();
  ctx.strokeStyle = '#8fb4c0';
  ctx.lineWidth = 3;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.stroke();
}

function ring(ctx, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(SHEET.buttonX, SHEET.buttonY, r, 0, Math.PI * 2); ctx.fill();
}

export function drawHouse(ctx) {
  ring(ctx, SHEET.houseOuter, '#27667a');       // twelve-foot, deep teal
  ring(ctx, SHEET.houseMid, '#f4ecd9');         // eight-foot, cream
  ring(ctx, SHEET.houseInner, '#c73e2e');       // four-foot, ember red
  ring(ctx, SHEET.buttonR + 9, '#f4ecd9');
  ring(ctx, SHEET.buttonR, '#e8a91c');          // the button, lantern gold
  ctx.strokeStyle = 'rgba(43,29,18,0.35)';
  ctx.lineWidth = 1.5;
  for (const r of [SHEET.houseOuter, SHEET.houseMid, SHEET.houseInner]) {
    ctx.beginPath(); ctx.arc(SHEET.buttonX, SHEET.buttonY, r, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawSheetLines(ctx) {
  ctx.strokeStyle = 'rgba(39,102,122,0.75)';
  ctx.lineWidth = 3;
  const line = (x, colour, width) => {
    ctx.strokeStyle = colour; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x, SHEET.top + 6); ctx.lineTo(x, SHEET.bottom - 6); ctx.stroke();
  };
  line(SHEET.hogX, '#c73e2e', 7);                       // hog line
  line(SHEET.teeX, 'rgba(39,102,122,0.8)', 3);          // tee line
  line(SHEET.backX, 'rgba(39,102,122,0.8)', 3);         // back line
  ctx.strokeStyle = 'rgba(39,102,122,0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(SHEET.left + 8, SHEET.centreY); ctx.lineTo(SHEET.right - 8, SHEET.centreY); ctx.stroke();
  // The hack: delivery foothold.
  ctx.fillStyle = '#33424a';
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY - 7, 30, 14, 4); ctx.fill();
  text(ctx, 'HOG', SHEET.hogX, SHEET.top + 22, 13, '#a93424', 'center', 800);
  text(ctx, 'TEE', SHEET.teeX, SHEET.top + 22, 13, '#27667a', 'center', 800);
  text(ctx, 'BACK', SHEET.backX, SHEET.top + 22, 13, '#27667a', 'center', 800);
  text(ctx, 'free-guard zone', (SHEET.hogX + SHEET.teeX) / 2, SHEET.bottom - 20, 13, 'rgba(39,102,122,0.75)', 'center', 400);
}

export function drawBrushTrail(ctx, trail) {
  if (!trail || trail.length < 2) return;
  // The polished path the brushes leave: a bright, widening arc on the ice.
  for (let pass = 0; pass < 3; pass++) {
    ctx.beginPath();
    trail.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = ['rgba(232,169,28,0.42)', 'rgba(255,214,130,0.65)', 'rgba(255,252,240,0.95)'][pass];
    ctx.lineWidth = [36, 23, 10][pass];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  // Brush strokes across the trail.
  ctx.strokeStyle = 'rgba(120,160,175,0.5)';
  ctx.lineWidth = 2;
  for (let i = 2; i < trail.length; i += 2) {
    const p = trail[i], q = trail[i - 1];
    const ang = Math.atan2(p.y - q.y, p.x - q.x) + Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(p.x - Math.cos(ang) * 15, p.y - Math.sin(ang) * 15);
    ctx.lineTo(p.x + Math.cos(ang) * 15, p.y + Math.sin(ang) * 15);
    ctx.stroke();
  }
}

export function drawStone(ctx, stone, highlighted) {
  const team = TEAMS[stone.team];
  ctx.fillStyle = 'rgba(30,50,60,0.28)';
  ctx.beginPath(); ctx.ellipse(stone.x + 4, stone.y + 6, STONE_R, STONE_R * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const granite = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 3, stone.x, stone.y, STONE_R);
  granite.addColorStop(0, '#9aa5a8');
  granite.addColorStop(0.65, '#626d70');
  granite.addColorStop(1, '#3d4649');
  ctx.fillStyle = granite;
  ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,28,30,0.7)';
  ctx.lineWidth = 1.5; ctx.stroke();
  // Coloured handle, rotating with the stone's turn.
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.colour;
  roundRect(ctx, -13, -5, 26, 10, 5); ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(10, 0, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (highlighted) {
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function drawSweepers(ctx, stone, time) {
  if (!stone) return;
  // Two brush heads working the ice just ahead of the stone.
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  for (const side of [-1, 1]) {
    const scrub = Math.sin(time * 22 + side * 2) * 13;
    const bx = stone.x + ux * 34 - uy * (side * 20 + scrub);
    const by = stone.y + uy * 34 + ux * (side * 20 + scrub);
    ctx.strokeStyle = '#7a4b21';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - ux * 44 - uy * side * 26, by - uy * 44 + ux * side * 26);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = side < 0 ? '#c73e2e' : '#e8a91c';
    roundRect(ctx, -6, -17, 12, 34, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = -14; i <= 14; i += 5) ctx.fillRect(4, i, 5, 2.4);
    ctx.restore();
  }
}

export function drawAim(ctx, state) {
  const points = predictPath(state.aimAngle, state.weight, state.spin);
  ctx.fillStyle = 'rgba(43,29,18,0.85)';
  points.forEach((p, i) => {
    if (i % 2) return;
    ctx.beginPath(); ctx.arc(p.x, p.y, i === points.length - 1 ? 6 : 3.4, 0, Math.PI * 2); ctx.fill();
  });
  const end = points[points.length - 1];
  ctx.strokeStyle = '#c73e2e';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(end.x, end.y, 15, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(247,236,212,0.92)';
  roundRect(ctx, end.x - 74, end.y - 52, 148, 26, 13); ctx.fill();
  text(ctx, 'rest here if clean', end.x, end.y - 38, 14, INK, 'center', 700);
  // Stone waiting in the hack.
  drawStone(ctx, { x: SHEET.hackX, y: SHEET.centreY, team: 'you', angle: state.spin * 0.6 }, false);
  // Broom target where the skip stands.
  const tx = SHEET.hackX + Math.cos(state.aimAngle) * 470;
  const ty = SHEET.centreY + Math.sin(state.aimAngle) * 470;
  ctx.strokeStyle = '#8e271b';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(tx, ty - 34); ctx.lineTo(tx, ty + 34); ctx.stroke();
  ctx.fillStyle = '#c73e2e';
  roundRect(ctx, tx - 7, ty - 40, 14, 16, 4); ctx.fill();
}

function stonesLeftPips(ctx, x, y, left, colour) {
  for (let i = 0; i < STONES_PER_TEAM; i++) {
    ctx.fillStyle = i < left ? colour : 'rgba(247,236,212,0.18)';
    ctx.beginPath(); ctx.arc(x + i * 19, y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(43,29,18,0.6)';
    ctx.lineWidth = 1; ctx.stroke();
  }
}

export function drawScoreboard(ctx, state) {
  const x = 972, y = 92, w = 264;
  ctx.fillStyle = '#2e1c0e';
  roundRect(ctx, x, y, w, 624, 16); ctx.fill();
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, 624, 16); ctx.stroke();
  const totals = matchTotals(state.scores);
  text(ctx, `END ${Math.min(state.end, ENDS_IN_MATCH)} of ${ENDS_IN_MATCH}`, x + w / 2, y + 34, 27, '#f3d9a4', 'center', 800);
  const hammerName = state.hammer === 'you' ? 'YOU' : 'LANTERN';
  ctx.fillStyle = state.hammer === 'you' ? '#c73e2e' : '#e8a91c';
  roundRect(ctx, x + 32, y + 56, w - 64, 36, 18); ctx.fill();
  text(ctx, `HAMMER: ${hammerName}`, x + w / 2 + 10, y + 75, hammerName.length > 3 ? 16.5 : 21, state.hammer === 'you' ? '#fff4e0' : INK, 'center', 800);
  // A little hammer glyph drawn, not an emoji: handle plus head.
  ctx.save();
  ctx.translate(x + 46, y + 74);
  ctx.rotate(-0.6);
  ctx.fillStyle = state.hammer === 'you' ? '#fff4e0' : INK;
  ctx.fillRect(-2, -4, 4, 18);
  ctx.fillRect(-9, -12, 18, 8);
  ctx.restore();
  text(ctx, 'last stone of the end', x + w / 2, y + 108, 14, '#cbb086', 'center', 400);

  // Traditional club scoreboard: a row per team, a peg per end.
  const tableY = y + 136;
  ctx.fillStyle = '#f7ecd4';
  roundRect(ctx, x + 18, tableY, w - 36, 118, 10); ctx.fill();
  text(ctx, 'END', x + 46, tableY + 22, 13, INK, 'center', 800);
  for (let e = 0; e < ENDS_IN_MATCH; e++) text(ctx, String(e + 1), x + 104 + e * 28, tableY + 22, 15, INK, 'center', 800);
  text(ctx, 'TOT', x + w - 34, tableY + 22, 13, INK, 'center', 800);
  [['you', totals.you], ['ai', totals.ai]].forEach(([team, total], row) => {
    const ry = tableY + 56 + row * 40;
    ctx.fillStyle = TEAMS[team].colour;
    ctx.beginPath(); ctx.arc(x + 36, ry, 10, 0, Math.PI * 2); ctx.fill();
    text(ctx, team === 'you' ? 'YOU' : 'LAN', x + 52, ry, 14, INK, 'left', 800);
    for (let e = 0; e < ENDS_IN_MATCH; e++) {
      const value = state.scores[team][e];
      text(ctx, value === undefined ? '·' : String(value), x + 104 + e * 28, ry, 19, INK, 'center', 800);
    }
    text(ctx, String(total), x + w - 34, ry, 24, INK, 'center', 800);
  });

  const counting = countingNow(state.stones);
  const chip = counting.team
    ? `Counting: ${counting.team === 'you' ? 'YOU' : 'LANTERN'} × ${counting.points}`
    : 'House is empty — draw one in';
  ctx.fillStyle = 'rgba(247,236,212,0.14)';
  roundRect(ctx, x + 18, tableY + 132, w - 36, 38, 19); ctx.fill();
  text(ctx, chip, x + w / 2, tableY + 152, 16, CREAM, 'center', 700);

  text(ctx, 'YOUR STONES', x + 24, tableY + 196, 14, '#f0b8ac', 'left', 800);
  stonesLeftPips(ctx, x + 34, tableY + 222, STONES_PER_TEAM - state.thrown.you, '#c73e2e');
  text(ctx, 'LANTERN STONES', x + 24, tableY + 252, 14, '#f3d9a4', 'left', 800);
  stonesLeftPips(ctx, x + 34, tableY + 278, STONES_PER_TEAM - state.thrown.ai, '#e8a91c');

  drawWeightMeter(ctx, state, x + 24, tableY + 308, w - 48);
}

export function drawWeightMeter(ctx, state, x, y, w) {
  text(ctx, `WEIGHT ${Math.round(state.weight)} — ${weightLabel(state.weight)}`, x, y, 16, CREAM, 'left', 800);
  const zones = [[0, 26, '#7fb069', 'GUARD'], [26, 58, '#4f9db8', 'DRAW'], [58, 74, '#e8a91c', 'HIT'], [74, 100, '#c73e2e', 'TAKEOUT']];
  for (const [from, to, colour, label] of zones) {
    ctx.fillStyle = colour;
    ctx.fillRect(x + (from / 100) * w, y + 24, ((to - from) / 100) * w, 22);
    text(ctx, label, x + ((from + to) / 200) * w, y + 35, 11, '#fff8e8', 'center', 800);
  }
  const px = x + (state.weight / 100) * w;
  ctx.fillStyle = '#fff8e8';
  ctx.beginPath();
  ctx.moveTo(px, y + 22); ctx.lineTo(px - 8, y + 11); ctx.lineTo(px + 8, y + 11);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(px - 2, y + 22, 4, 28);
  const turn = state.spin < -0.2 ? 'OUT-TURN (curls up)' : state.spin > 0.2 ? 'IN-TURN (curls down)' : 'NO TURN — runs straight';
  text(ctx, turn, x, y + 70, 16, '#f3d9a4', 'left', 700);
}

export function drawBanner(ctx, title, subtitle) {
  // High on the sheet, so the measured house stays visible beneath it.
  ctx.fillStyle = 'rgba(36,22,17,0.92)';
  roundRect(ctx, 178, 146, 560, 126, 18); ctx.fill();
  ctx.strokeStyle = '#e8a91c';
  ctx.lineWidth = 3;
  roundRect(ctx, 178, 146, 560, 126, 18); ctx.stroke();
  text(ctx, title, 458, 192, 38, '#f7ecd4', 'center', 800);
  text(ctx, subtitle, 458, 238, 18, '#f3d9a4', 'center', 400);
}

export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(36,22,17,0.94)';
  roundRect(ctx, 150, 150, 680, 500, 18); ctx.fill();
  ctx.strokeStyle = '#e8a91c'; ctx.lineWidth = 3;
  roundRect(ctx, 150, 150, 680, 500, 18); ctx.stroke();
  const lines = [
    ['HOW TO CURL AT THE LANTERN SHEET', 26, '#f7ecd4'],
    ['Mouse aims the broom · A/D fine line · W/S or wheel sets weight', 18, CREAM],
    ['Q out-turn · E in-turn · Z no turn — spin curls the stone late', 18, CREAM],
    ['Click or SPACE delivers. The dotted line is honest physics.', 18, CREAM],
    ['While your stone runs, HOLD mouse / SPACE to sweep:', 18, '#ffd76a'],
    ['sweeping cuts friction and straightens the curl — carry it farther.', 18, CREAM],
    ['', 12, CREAM],
    ['Closest stone to the button scores; only one team scores per end.', 18, CREAM],
    ['Hammer (last stone) passes to the team that did not score.', 18, CREAM],
    ['Blank an end and the hammer stays — a plan, not a failure.', 18, CREAM],
    ['Guards before the tee are free: knock one out early and it is', 18, CREAM],
    ['restored, your shooter removed. Short of the hog line: removed.', 18, CREAM],
    ['R restarts the match · H closes this card', 16, '#cbb086'],
  ];
  lines.forEach(([line, size, colour], i) => text(ctx, line, 490, 196 + i * 36, size, colour, 'center', i === 0 ? 800 : 400));
}

export function drawScene(ctx, state, time) {
  drawLanternClub(ctx, time);
  drawSheet(ctx);
  drawBrushTrail(ctx, state.trail);
  if (state.mode === 'aim' && state.turn === 'you') drawAim(ctx, state);
  const countingIds = new Set((state.countingHighlight || []).map((s) => s.id));
  for (const stone of state.stones) drawStone(ctx, stone, countingIds.has(stone.id));
  if (state.sweeping && state.activeStone) drawSweepers(ctx, state.activeStone, time);
  drawScoreboard(ctx, state);
  // Call bar under the sheet: whose stone, what was called.
  ctx.fillStyle = 'rgba(36,22,17,0.9)';
  roundRect(ctx, 84, 730, 844, 48, 12); ctx.fill();
  text(ctx, state.message, 104, 755, 19, '#f7ecd4', 'left', 700);
  if (state.mode === 'slide' && state.sweeping) {
    ctx.fillStyle = 'rgba(142,39,27,0.92)';
    roundRect(ctx, 356, 134, 300, 42, 21); ctx.fill();
    text(ctx, 'SWEEP! line straightening', 506, 156, 20, '#fff4e0', 'center', 800);
  }
  if (state.banner) drawBanner(ctx, state.banner.title, state.banner.subtitle);
  if (state.showHelp) drawHelp(ctx);
}
