// Jungle Copa — the world: pitch geometry, the ball, goals and kickoffs.
// Nothing here knows about drawing or input; it only moves the ball,
// decides when a goal happened, and resets the teams for kickoff.

import {
  BALL,
  GOAL_DEPTH,
  GOAL_HALF,
  PITCH,
  PLAYER,
} from './config.js';

export function pitchCenterY() {
  return PITCH.y + PITCH.h / 2;
}

export function goalMouthTop() {
  return pitchCenterY() - GOAL_HALF;
}

export function goalMouthBottom() {
  return pitchCenterY() + GOAL_HALF;
}

// A fresh ball at the centre spot, at rest.
export function freshBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: pitchCenterY(),
    vx: 0,
    vy: 0,
    z: 0, // height above the grass (a shot lifts the ball)
    vz: 0,
    lastTouch: null, // 'home' | 'away' | null
    lastKicker: null, // player who last struck the ball
    owner: null, // player currently dribbling, or null for a loose ball
  };
}

// Give the ball an impulse in a direction, with an optional lift.
export function kickBall(ball, angle, power, lift = 0) {
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = lift;
  ball.owner = null;
}

// One physics step (called at a fixed 60 Hz). Returns an event string:
// 'goal-home' | 'goal-away' | 'post' | 'out' | null.
export function stepBall(ball) {
  // Rolling / flying.
  ball.x += ball.vx;
  ball.y += ball.vy;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz;
    ball.vz -= BALL.gravity;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const drag = ball.z > 0 ? BALL.airFriction : BALL.friction;
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < 0.05) {
    ball.vx = 0;
    ball.vy = 0;
  }

  const cy = pitchCenterY();
  const inMouth = ball.y > cy - GOAL_HALF && ball.y < cy + GOAL_HALF;

  // Goal posts: two small circles at each mouth corner. A low ball
  // bounces off them; a lifted ball sails over the crossbar line.
  for (const gx of [PITCH.x, PITCH.x + PITCH.w]) {
    for (const gy of [cy - GOAL_HALF, cy + GOAL_HALF]) {
      const dx = ball.x - gx;
      const dy = ball.y - gy;
      const d = Math.hypot(dx, dy);
      if (d < BALL.r + 5 && ball.z < 16) {
        const nx = dx / (d || 1);
        const ny = dy / (d || 1);
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.x = gx + nx * (BALL.r + 5);
          ball.y = gy + ny * (BALL.r + 5);
          return 'post';
        }
      }
    }
  }

  // Goal line crossings (only while the ball is low enough to count).
  if (ball.z < 18) {
    if (ball.x - BALL.r <= PITCH.x && inMouth) return 'goal-away'; // into the west goal
    if (ball.x + BALL.r >= PITCH.x + PITCH.w && inMouth) return 'goal-home'; // into the east goal
  }

  // Touchlines and goal lines outside the mouth: bounce back in.
  if (ball.x < PITCH.x + BALL.r && !inMouth) {
    ball.x = PITCH.x + BALL.r;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > PITCH.x + PITCH.w - BALL.r && !inMouth) {
    ball.x = PITCH.x + PITCH.w - BALL.r;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y < PITCH.y + BALL.r) {
    ball.y = PITCH.y + BALL.r;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.y + PITCH.h - BALL.r) {
    ball.y = PITCH.y + PITCH.h - BALL.r;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }

  // Keep the ball from drifting deep behind a goal when it is inside
  // the mouth but above the crossbar height.
  if (ball.x < PITCH.x - GOAL_DEPTH) {
    ball.x = PITCH.x - GOAL_DEPTH;
    ball.vx = Math.abs(ball.vx) * 0.4;
  }
  if (ball.x > PITCH.x + PITCH.w + GOAL_DEPTH) {
    ball.x = PITCH.x + PITCH.w + GOAL_DEPTH;
    ball.vx = -Math.abs(ball.vx) * 0.4;
  }
  return null;
}

// A player traps a loose ball when it is close and slow enough.
export function canTrap(player, ball) {
  if (ball.owner) return false;
  const d = Math.hypot(ball.x - player.x, ball.y - player.y);
  const speed = Math.hypot(ball.vx, ball.vy);
  return d < BALL.trapRadius && speed < 9 && ball.z < 22;
}

// Dribbling: the ball rides just ahead of its owner's feet.
export function dribble(ball, player, dtScale = 1) {
  const fx = player.faceX;
  const fy = player.faceY;
  ball.x = player.x + fx * (PLAYER.r + 8);
  ball.y = player.y + fy * (PLAYER.r + 8);
  ball.vx = player.vx * 0.9 * dtScale;
  ball.vy = player.vy * 0.9 * dtScale;
  ball.z = 0;
  ball.vz = 0;
}

export function clampToPitch(p, margin = PLAYER.r) {
  p.x = Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.w - margin, p.x));
  p.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, p.y));
}

// Fireflies drifting over the clearing: fixed positions from a seeded
// rng so screenshots are deterministic, animated only by time.
export function makeFireflies(rng, count = 42) {
  const flies = [];
  for (let i = 0; i < count; i++) {
    flies.push({
      x: PITCH.x + rng() * PITCH.w,
      y: PITCH.y - 30 + rng() * (PITCH.h + 70),
      phase: rng() * Math.PI * 2,
      speed: 0.5 + rng() * 1.2,
    });
  }
  return flies;
}
