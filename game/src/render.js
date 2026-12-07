// Jungle Copa — everything the eye sees, drawn procedurally on canvas:
// golden-hour sky, jungle canopy, a waterfall behind the east goal,
// a striped pitch with marked areas, the two teams, the ball, the
// scoreboard and clock, fireflies, and the title / goal / full-time
// screens. No images are loaded; every pixel is code.

import {
  CANVAS_H,
  CANVAS_W,
  GOAL_DEPTH,
  GOAL_HALF,
  HUD_H,
  PALETTE,
  PITCH,
  PLAYER,
  POST_R,
  TEAMS,
} from './config.js';
import { goalMouthBottom, goalMouthTop, pitchCenterY } from './world.js';
import { mulberry32 } from './random.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, timeMs) {
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.45, PALETTE.skyMid);
  g.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Low golden sun over the waterfall.
  const sunX = CANVAS_W - 180;
  const sunY = 96;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  glow.addColorStop(0, 'rgba(255,246,200,0.95)');
  glow.addColorStop(0.35, 'rgba(255,214,120,0.55)');
  glow.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds, slow and soft.
  ctx.fillStyle = 'rgba(255,235,200,0.5)';
  for (let i = 0; i < 4; i++) {
    const cx = ((timeMs * 0.004 + i * 340) % (CANVAS_W + 240)) - 120;
    const cy = 34 + i * 14;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 64, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 40, cy + 5, 44, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// A jungle canopy silhouette along an edge, built from leafy bumps.
function drawCanopy(ctx, yBase, height, colour, seedOffset, timeMs) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, yBase);
  const sway = Math.sin(timeMs * 0.0004) * 3;
  for (let x = 0; x <= CANVAS_W; x += 26) {
    const bump = 10 + 14 * Math.abs(Math.sin((x + seedOffset) * 0.021));
    ctx.lineTo(x, yBase - bump - sway * Math.sin(x * 0.01));
  }
  ctx.lineTo(CANVAS_W, yBase + height);
  ctx.lineTo(0, yBase + height);
  ctx.closePath();
  ctx.fill();
  // Hanging vines.
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const x = 60 + i * 140 + Math.sin(i * 7) * 30;
    const len = 26 + ((i * 37) % 42);
    ctx.beginPath();
    ctx.moveTo(x, yBase);
    ctx.quadraticCurveTo(x + 8, yBase + len * 0.6, x + 2, yBase + len);
    ctx.stroke();
  }
}

// The waterfall behind the east (right) goal.
function drawWaterfall(ctx, timeMs) {
  const x0 = PITCH.x + PITCH.w + 6;
  const top = PITCH.y - 30;
  const bottom = PITCH.y + PITCH.h + 26;
  // Rock face.
  ctx.fillStyle = '#5d4a33';
  ctx.beginPath();
  ctx.moveTo(x0 - 8, top);
  ctx.lineTo(CANVAS_W, top - 6);
  ctx.lineTo(CANVAS_W, bottom);
  ctx.lineTo(x0 - 8, bottom);
  ctx.closePath();
  ctx.fill();
  // Falling water: bright streaks that scroll downward.
  const fall = ctx.createLinearGradient(0, top, 0, bottom);
  fall.addColorStop(0, PALETTE.waterTop);
  fall.addColorStop(0.5, PALETTE.waterMid);
  fall.addColorStop(1, PALETTE.waterLow);
  ctx.fillStyle = fall;
  ctx.fillRect(x0 + 8, top + 8, 34, bottom - top - 8);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const sx = x0 + 12 + i * 5;
    const offset = (timeMs * 0.12 + i * 47) % (bottom - top);
    ctx.beginPath();
    ctx.moveTo(sx, top + 8 + offset * 0.4);
    ctx.lineTo(sx, top + 8 + offset);
    ctx.stroke();
  }
  // Foam pool at the base.
  ctx.fillStyle = 'rgba(220,245,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(x0 + 26, bottom - 6, 34, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Mist.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.ellipse(x0 + 22, bottom - 26, 26, 16, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPitch(ctx) {
  // Grass with mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    const sx = PITCH.x + (i * PITCH.w) / stripes;
    ctx.fillRect(sx, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  // Touchline dirt edge.
  ctx.strokeStyle = PALETTE.dirt;
  ctx.lineWidth = 4;
  ctx.strokeRect(PITCH.x - 2, PITCH.y - 2, PITCH.w + 4, PITCH.h + 4);

  const cx = PITCH.x + PITCH.w / 2;
  const cy = pitchCenterY();
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 2.5;
  // Boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(cx, PITCH.y);
  ctx.lineTo(cx, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? gx : gx - 150,
      cy - 96,
      150,
      192,
    );
    ctx.strokeRect(
      side === 0 ? gx : gx - 64,
      cy - 52,
      64,
      104,
    );
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(gx + dir * 108, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cornerY of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(gx, cornerY, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, side) {
  // side 0 = west (left), 1 = east (right). The east goal sits in
  // front of the waterfall; the west goal in front of the jungle.
  const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const dir = side === 0 ? -1 : 1;
  const top = goalMouthTop();
  const bottom = goalMouthBottom();
  // Net.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(
    side === 0 ? gx - GOAL_DEPTH : gx,
    top,
    GOAL_DEPTH,
    bottom - top,
  );
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let y = top; y <= bottom; y += 10) {
    ctx.beginPath();
    ctx.moveTo(side === 0 ? gx - GOAL_DEPTH : gx, y);
    ctx.lineTo(side === 0 ? gx : gx + GOAL_DEPTH, y);
    ctx.stroke();
  }
  for (let x = 0; x <= GOAL_DEPTH; x += 8) {
    ctx.beginPath();
    ctx.moveTo((side === 0 ? gx - x : gx + x), top);
    ctx.lineTo((side === 0 ? gx - x : gx + x), bottom);
    ctx.stroke();
  }
  // Frame: posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gx + dir * GOAL_DEPTH, top);
  ctx.lineTo(gx, top);
  ctx.lineTo(gx, bottom);
  ctx.lineTo(gx + dir * GOAL_DEPTH, bottom);
  ctx.stroke();
  // Post caps.
  ctx.fillStyle = '#ffdf3d';
  for (const py of [top, bottom]) {
    ctx.beginPath();
    ctx.arc(gx, py, POST_R + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineCap = 'butt';
}

function drawPlayer(ctx, p, isControlled, timeMs) {
  const def = TEAMS[p.team];
  const bob = Math.hypot(p.vx, p.vy) > 0.5 ? Math.sin(timeMs * 0.02 + p.number * 2) * 1.5 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER.r - 2, PLAYER.r * 0.9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, PLAYER.r + 6, 0, Math.PI * 2);
    ctx.stroke();
    // Little arrow above.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER.r - 16 + Math.sin(timeMs * 0.006) * 2);
    ctx.lineTo(p.x - 6, p.y - PLAYER.r - 26 + Math.sin(timeMs * 0.006) * 2);
    ctx.lineTo(p.x + 6, p.y - PLAYER.r - 26 + Math.sin(timeMs * 0.006) * 2);
    ctx.closePath();
    ctx.fill();
  }
  // Legs (shorts).
  ctx.fillStyle = def.shorts;
  ctx.fillRect(p.x - 9, p.y + 4 + bob, 7, 10);
  ctx.fillRect(p.x + 2, p.y + 4 - bob, 7, 10);
  // Shirt.
  ctx.fillStyle = def.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob, PLAYER.r - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Head.
  ctx.fillStyle = def.skin;
  ctx.beginPath();
  ctx.arc(p.x + p.faceX * 3, p.y - PLAYER.r + 2 + bob, 7, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#1a1a1a';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 1 + bob);
  // Tired players sag: a small sweat drop when stamina is low.
  if (p.stamina < PLAYER.tiredBelow) {
    ctx.fillStyle = '#9fd8ff';
    ctx.beginPath();
    ctx.arc(p.x + 10, p.y - 12, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, ball, timeMs) {
  const scale = 1 + ball.z * 0.008;
  const shadowScale = Math.max(0.4, 1 - ball.z * 0.012);
  // Shadow stays on the grass.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_R + 3, 9 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z;
  // Ball body.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_R * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Spinning pentagon patches.
  const spin = timeMs * 0.004 * (Math.hypot(ball.vx, ball.vy) * 0.2 + 0.2);
  ctx.fillStyle = '#222222';
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(
      ball.x + Math.cos(a) * 4.5 * scale,
      by + Math.sin(a) * 4.5 * scale,
      2.2 * scale,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
}

const BALL_R = 9;

function drawFireflies(ctx, fireflies, timeMs) {
  for (const f of fireflies) {
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(timeMs * 0.001 * f.speed + f.phase));
    const x = f.x + Math.sin(timeMs * 0.0004 * f.speed + f.phase) * 12;
    const y = f.y + Math.cos(timeMs * 0.0005 * f.speed + f.phase) * 8;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 9);
    glow.addColorStop(0, `rgba(255,233,138,${0.9 * twinkle})`);
    glow.addColorStop(1, 'rgba(255,233,138,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,244,180,${twinkle})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Spectators along both touchlines: simple colourful figures on a
// dark stand strip, so they read against the sky and the canopy.
// Their layout comes from a fixed seed, so every frame — and every
// screenshot — places the same crowd in the same seats. On a goal
// they jump and throw their arms up; otherwise they just sway.
const CROWD_SHIRTS = [
  '#ff5a6e',
  '#ffd76a',
  '#7ee081',
  '#9fd8ff',
  '#ff9e57',
  '#c77dff',
  '#ffffff',
  '#ff8fab',
];
const CROWD_SKINS = ['#8a5a3b', '#6b4423', '#c98d5f', '#e8b48a'];

function drawCrowd(ctx, state, timeMs) {
  const rng = mulberry32(20261207);
  const cheer = state.phase === 'goal' ? Math.min(1, 0.35 + (state.celebrationT ?? 0)) : 0;
  const rows = [
    { top: 58, feet: 82 },
    { top: 424, feet: 448 },
  ];
  for (const row of rows) {
    // The stand strip the crowd sits on.
    ctx.fillStyle = 'rgba(10,26,14,0.6)';
    ctx.fillRect(PITCH.x, row.top, PITCH.w, row.feet - row.top + 2);
    const count = 24;
    for (let i = 0; i < count; i++) {
      const x = PITCH.x + 22 + (i + 0.5) * ((PITCH.w - 44) / count) + (rng() - 0.5) * 12;
      const shirt = CROWD_SHIRTS[Math.floor(rng() * CROWD_SHIRTS.length)];
      const skin = CROWD_SKINS[Math.floor(rng() * CROWD_SKINS.length)];
      const hop =
        cheer > 0
          ? Math.abs(Math.sin(timeMs * 0.02 + i * 1.7)) * 9 * cheer
          : Math.sin(timeMs * 0.001 + i * 1.3) * 1;
      const y = row.feet - hop;
      // Body.
      ctx.fillStyle = shirt;
      roundRect(ctx, x - 6, y - 14, 12, 14, 4);
      ctx.fill();
      // Head.
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(x, y - 18, 5, 0, Math.PI * 2);
      ctx.fill();
      // Arms: thrown up while cheering a goal, resting otherwise.
      ctx.strokeStyle = shirt;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      if (cheer > 0.4) {
        ctx.moveTo(x - 5, y - 12);
        ctx.lineTo(x - 9, y - 23);
        ctx.moveTo(x + 5, y - 12);
        ctx.lineTo(x + 9, y - 23);
      } else {
        ctx.moveTo(x - 5, y - 12);
        ctx.lineTo(x - 8, y - 4);
        ctx.moveTo(x + 5, y - 12);
        ctx.lineTo(x + 8, y - 4);
      }
      ctx.stroke();
    }
  }
}

function drawConfetti(ctx, particles) {
  for (const pt of particles) {
    ctx.fillStyle = pt.color;
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);
    ctx.fillRect(-3, -2, 6, 4);
    ctx.restore();
  }
}

function formatClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function drawHUD(ctx, state) {
  // Top bar.
  ctx.fillStyle = 'rgba(10,26,14,0.82)';
  ctx.fillRect(0, 0, CANVAS_W, HUD_H);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, HUD_H - 2, CANVAS_W, 2);

  // Left: competition name.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('🌿 JUNGLE COPA', 18, HUD_H / 2 - 8);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px sans-serif';
  ctx.fillText('5-a-side in the rainforest clearing', 18, HUD_H / 2 + 12);

  // Centre: scoreboard + clock. Two rows inside the box, each
  // sub-label centred under its own column with clear space above
  // and below, so nothing is cut at the box edge or overlaps.
  const cx = CANVAS_W / 2;
  ctx.fillStyle = '#0d2b16';
  roundRect(ctx, cx - 200, 5, 400, HUD_H - 10, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5b301';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('JAG', cx - 140, 20);
  ctx.fillStyle = '#ff5a6e';
  ctx.fillText('MAC', cx + 140, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${state.score.home}  -  ${state.score.away}`, cx, 20);
  const phaseLabel =
    state.phase === 'play' ? 'LIVE' : state.phase === 'goal' ? 'GOAL!' : state.phase === 'end' ? 'FULL TIME' : 'KICK-OFF';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText(phaseLabel, cx - 140, 41);
  ctx.fillText('3:00 match', cx + 140, 41);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(formatClock(state.clock), cx, 41);

  // Right: stamina of the controlled player.
  const p = state.controlled;
  if (p) {
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(`#${p.number} STAMINA`, CANVAS_W - 18, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, CANVAS_W - 168, 24, 150, 10, 5);
    ctx.fill();
    const frac = Math.max(0, p.stamina / 100);
    ctx.fillStyle = frac > 0.5 ? '#7ee081' : frac > 0.25 ? '#ffc93d' : '#ff5a6e';
    roundRect(ctx, CANVAS_W - 168, 24, 150 * frac, 10, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '11px sans-serif';
    ctx.fillText('Shift = sprint', CANVAS_W - 18, 46);
  }
}

function drawControlsHint(ctx) {
  // The hint sits on its own dark pill, drawn after the bottom
  // canopy fringe, so no letter is ever cut by the foliage or the
  // frame edge.
  const text =
    'WASD / arrows move   •   Space shoot   •   K pass   •   Shift sprint   •   Click pitch to pass / shoot that way';
  ctx.font = '12px sans-serif';
  const w = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(10,26,14,0.8)';
  roundRect(ctx, CANVAS_W / 2 - w / 2 - 12, CANVAS_H - 24, w + 24, 18, 9);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(text, CANVAS_W / 2, CANVAS_H - 15);
}

function centerText(ctx, text, y, font, colour) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(text, CANVAS_W / 2, y);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,20,10,0.45)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  centerText(ctx, '🌿 JUNGLE COPA 🌿', 108, 'bold 64px sans-serif', '#ffd76a');
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  centerText(ctx, 'Five-a-side football in a rainforest clearing', 152, '20px sans-serif', '#ffffff');
  centerText(ctx, 'JAGUARS  vs  MACAWS', 196, 'bold 24px sans-serif', '#ffffff');
  centerText(ctx, 'Golden hour. Fireflies. One waterfall. Three minutes. No mercy.', 226, '15px sans-serif', 'rgba(255,255,255,0.85)');

  // Kick-off button.
  const bx = CANVAS_W / 2 - 150;
  const by = 268;
  ctx.fillStyle = '#f5b301';
  roundRect(ctx, bx, by, 300, 52, 12);
  ctx.fill();
  ctx.strokeStyle = '#7a5200';
  ctx.lineWidth = 2;
  ctx.stroke();
  centerText(ctx, '⚽  KICK OFF', by + 26, 'bold 24px sans-serif', '#1d2b12');

  centerText(ctx, 'Move: WASD / arrows      Shoot: Space      Pass: K      Sprint: Shift', 352, '14px sans-serif', 'rgba(255,255,255,0.9)');
  centerText(ctx, 'Mouse: click the pitch to pass or shoot toward that spot', 376, '14px sans-serif', 'rgba(255,255,255,0.9)');
  centerText(ctx, 'First to the most goals when the clock hits 0:00 wins the Copa.', 404, '14px sans-serif', 'rgba(255,255,255,0.75)');
  centerText(ctx, 'Tip: pass before you shoot — a moving ball beats a set defence.', 432, '13px sans-serif', 'rgba(255,215,106,0.9)');
}

function drawGoalBanner(ctx, state) {
  // A compact ribbon tucked under the HUD at the top of the pitch,
  // so the players, the ball and the goal stay visible around it.
  const t = state.celebrationT ?? 0;
  const pop = Math.min(1, t / 0.25);
  ctx.save();
  ctx.translate(CANVAS_W / 2, 88);
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(10,26,14,0.88)';
  roundRect(ctx, -165, 0, 330, 42, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('GOAL!', 0, 13);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#ffffff';
  const scorer = state.lastScorer || 'Jaguars';
  ctx.fillText(`${scorer} — through the waterfall mist`, 0, 31);
  ctx.restore();
}

function drawEndScreen(ctx, state) {
  ctx.fillStyle = 'rgba(8,20,10,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  centerText(ctx, 'FULL TIME', 96, 'bold 56px sans-serif', '#ffd76a');
  centerText(ctx, `JAGUARS  ${state.score.home}  —  ${state.score.away}  MACAWS`, 152, 'bold 32px sans-serif', '#ffffff');
  const result =
    state.score.home > state.score.away
      ? '🏆 The Jaguars lift the Jungle Copa!'
      : state.score.away > state.score.home
        ? '🏆 The Macaws steal the Jungle Copa!'
        : '🤝 All square in the clearing — a replay it is.';
  centerText(ctx, result, 196, '20px sans-serif', '#ffffff');
  // Scorers.
  centerText(ctx, 'GOALS', 240, 'bold 16px sans-serif', '#ffd76a');
  const lines = state.scorers.length > 0 ? state.scorers : ['No goals — the keepers were unbeatable.'];
  lines.forEach((line, i) => {
    centerText(ctx, line, 266 + i * 22, '15px sans-serif', 'rgba(255,255,255,0.9)');
  });
  // Restart button.
  const by = 360;
  ctx.fillStyle = '#f5b301';
  roundRect(ctx, CANVAS_W / 2 - 150, by, 300, 48, 12);
  ctx.fill();
  ctx.strokeStyle = '#7a5200';
  ctx.lineWidth = 2;
  ctx.stroke();
  centerText(ctx, '↻  PLAY AGAIN  (R)', by + 24, 'bold 20px sans-serif', '#1d2b12');
  centerText(ctx, 'Thanks for playing Jungle Copa — see you at the waterfall.', 432, '13px sans-serif', 'rgba(255,255,255,0.75)');
}

// The whole scene, in draw order: sky, jungle, waterfall, pitch,
// goals, crowd, players, ball, fireflies, HUD, then the phase overlay.
export function drawScene(ctx, state, timeMs) {
  drawSky(ctx, timeMs);
  drawCanopy(ctx, 62, 40, PALETTE.canopyDark, 11, timeMs);
  drawWaterfall(ctx, timeMs);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  drawCrowd(ctx, state, timeMs);
  // Players sorted by y so nearer feet draw over farther ones.
  const players = [...state.teams.home, ...state.teams.away].sort((a, b) => a.y - b.y);
  for (const p of players) {
    drawPlayer(ctx, p, p === state.controlled, timeMs);
  }
  drawBall(ctx, state.ball, timeMs);
  drawFireflies(ctx, state.fireflies, timeMs);
  if (state.particles) drawConfetti(ctx, state.particles);
  // Lower jungle fringe over the bottom edge of the pitch.
  drawCanopy(ctx, CANVAS_H + 6, 26, PALETTE.canopyMid, 47, timeMs);
  drawHUD(ctx, state);
  drawControlsHint(ctx);

  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'goal') drawGoalBanner(ctx, state);
  else if (state.phase === 'end') drawEndScreen(ctx, state);
}
