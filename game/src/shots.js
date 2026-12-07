// Jungle Copa — deterministic screenshot scenes.
// ?shot=start|play|goal|end&seed=N renders one fixed frame, built from
// a seeded rng so the same URL always produces the same pixels. The
// live game never uses these scenes; they exist so the entry's
// screenshots are reproducible renders of the real game code.

import { CANVAS_H, CANVAS_W, MATCH_SECONDS, PITCH } from './config.js';
import { createTeams, resetForKickoff } from './players.js';
import { freshBall, makeFireflies, pitchCenterY } from './world.js';
import { mulberry32, range } from './random.js';

function baseState(seed) {
  const rng = mulberry32(seed);
  const teams = createTeams(rng);
  const taker = resetForKickoff(teams, 'home');
  const ball = freshBall();
  ball.owner = taker;
  return {
    phase: 'play',
    teams,
    ball,
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    scorers: [],
    fireflies: makeFireflies(rng),
    particles: [],
    controlled: taker,
    lastScorer: null,
    celebrationT: 0,
    autoplay: false,
    timeMs: 24000,
  };
}

// Title screen: both teams lined up for kickoff, ball on the spot.
export function shotStart(seed) {
  const state = baseState(seed);
  state.phase = 'title';
  state.clock = MATCH_SECONDS;
  return state;
}

// Open play: the Jaguars' number 9 dribbles at the Macaws' box while
// the keeper rushes out and a defender closes in.
export function shotPlay(seed) {
  const state = baseState(seed);
  const rng = mulberry32(seed + 7);
  state.phase = 'play';
  state.clock = 142; // 2:22 left
  state.score = { home: 1, away: 1 };
  const striker = state.teams.home.find((p) => p.role === 'FW');
  const mate = state.teams.home.find((p) => p.role === 'DF');
  const keeper = state.teams.away.find((p) => p.role === 'GK');
  const defender = state.teams.away.find((p) => p.role === 'DF');
  striker.x = PITCH.x + PITCH.w * 0.78;
  striker.y = pitchCenterY() - 34;
  striker.faceX = 1;
  striker.faceY = 0;
  state.ball.owner = striker;
  state.ball.x = striker.x + 24;
  state.ball.y = striker.y + 4;
  mate.x = PITCH.x + PITCH.w * 0.6;
  mate.y = pitchCenterY() + 78;
  keeper.x = PITCH.x + PITCH.w - 52;
  keeper.y = pitchCenterY() - 18;
  defender.x = striker.x - 46;
  defender.y = striker.y + 40;
  defender.faceX = 1;
  // A few midfielders spread across the clearing for depth.
  state.teams.home.forEach((p, i) => {
    if (p.role === 'FW' && p !== striker) {
      p.x = PITCH.x + PITCH.w * (0.55 + i * 0.05);
      p.y = pitchCenterY() + 96;
    }
  });
  state.teams.away.forEach((p, i) => {
    if (p.role === 'FW') {
      p.x = PITCH.x + PITCH.w * (0.42 + i * 0.06);
      p.y = pitchCenterY() - 96 + i * 30;
    }
  });
  state.controlled = striker;
  state.timeMs = 24000 + seed * 137;
  // A couple of fireflies drift over the action.
  state.fireflies = state.fireflies.map((f, i) => ({
    ...f,
    x: range(rng, PITCH.x, PITCH.x + PITCH.w),
    y: range(rng, PITCH.y - 20, PITCH.y + PITCH.h + 10),
  }));
  return state;
}

// The moment after a goal: the ball in the east net, the scorer
// celebrating, confetti and fireflies bursting over the waterfall.
export function shotGoal(seed) {
  const state = baseState(seed);
  const rng = mulberry32(seed + 13);
  state.phase = 'goal';
  state.clock = 118;
  state.score = { home: 2, away: 1 };
  state.lastScorer = 'Jaguars #9';
  state.scorers = ['12:04 — Jaguars #9 (through ball from #4)', '31:47 — Macaws #10', '58:12 — Jaguars #9'];
  state.celebrationT = 0.4;
  state.timeMs = 24000 + seed * 211;
  const striker = state.teams.home.find((p) => p.role === 'FW');
  striker.x = PITCH.x + PITCH.w - 120;
  striker.y = pitchCenterY() + 60;
  striker.faceX = 1;
  state.ball.owner = null;
  state.ball.x = PITCH.x + PITCH.w + 12;
  state.ball.y = pitchCenterY() - 12;
  state.ball.z = 0;
  const keeper = state.teams.away.find((p) => p.role === 'GK');
  keeper.x = PITCH.x + PITCH.w - 60;
  keeper.y = pitchCenterY() + 44;
  // Confetti frozen mid-burst above the goal.
  const colours = ['#ffd76a', '#ff5a6e', '#7ee081', '#9fd8ff', '#ffffff'];
  state.particles = [];
  for (let i = 0; i < 90; i++) {
    state.particles.push({
      x: PITCH.x + PITCH.w - 220 + rng() * 320,
      y: PITCH.y + 20 + rng() * 200,
      rot: rng() * Math.PI * 2,
      color: colours[Math.floor(rng() * colours.length)],
    });
  }
  state.controlled = striker;
  return state;
}

// Full time: the result screen with the final score and scorers.
export function shotEnd(seed) {
  const state = baseState(seed);
  state.phase = 'end';
  state.clock = 0;
  state.score = { home: 3, away: 2 };
  state.scorers = [
    '12:04 — Jaguars #9',
    '31:47 — Macaws #10',
    '58:12 — Jaguars #9',
    '74:33 — Macaws #7',
    '88:51 — Jaguars #4',
  ];
  state.timeMs = 24000 + seed * 91;
  // Teams drift back to their halves as the whistle blows.
  state.teams.home.forEach((p, i) => {
    p.x = PITCH.x + PITCH.w * (0.3 + i * 0.07);
    p.y = pitchCenterY() + (i % 2 === 0 ? -60 : 60);
  });
  state.teams.away.forEach((p, i) => {
    p.x = PITCH.x + PITCH.w * (0.55 + i * 0.05);
    p.y = pitchCenterY() + (i % 2 === 0 ? 70 : -70);
  });
  state.ball.owner = null;
  state.ball.x = PITCH.x + PITCH.w / 2;
  state.ball.y = pitchCenterY();
  return state;
}

export function buildShotScene(kind, seed) {
  switch (kind) {
    case 'start':
      return shotStart(seed);
    case 'play':
      return shotPlay(seed);
    case 'goal':
      return shotGoal(seed);
    case 'end':
      return shotEnd(seed);
    default:
      return null;
  }
}

// The canvas size every screenshot is taken at.
export function shotCanvasSize() {
  return { w: CANVAS_W, h: CANVAS_H };
}
