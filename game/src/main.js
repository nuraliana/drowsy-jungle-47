// Jungle Copa — the game itself: the state machine (title, kickoff,
// play, goal celebration, full time), the fixed-step loop, the match
// clock, goal handling, confetti, and the deterministic screenshot
// mode (?shot=...&seed=N) plus the automated play-test hooks
// (?quick=1 shortens the match, ?autoplay=1 lets the AI play both
// sides, ?speed=N fast-forwards the clock).

import {
  CANVAS_H,
  CANVAS_W,
  GOAL_CELEBRATION_MS,
  MATCH_SECONDS,
  PITCH,
  QUICK_SECONDS,
} from './config.js';
import { mulberry32, queryParam } from './random.js';
import { createInput, consumeEdges } from './input.js';
import {
  createTeams,
  resetForKickoff,
  updatePlayers,
} from './players.js';
import {
  freshBall,
  makeFireflies,
  pitchCenterY,
  stepBall,
} from './world.js';
import { drawScene } from './render.js';
import { buildShotScene } from './shots.js';
import {
  playGoalCheer,
  playWhistle,
  playBounce,
  setCrowdExcitement,
  startCrowd,
  unlockAudio,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const input = createInput(canvas);
const rng = mulberry32((Math.random() * 0xffffffff) >>> 0);

const debugEl = document.getElementById('debug');
const errors = [];
window.addEventListener('error', (e) => {
  errors.push(String(e.message || e.error || 'unknown error'));
  updateDebug();
});
window.addEventListener('unhandledrejection', (e) => {
  errors.push(`rejection: ${String(e.reason)}`);
  updateDebug();
});

function formatClockLine(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---- game state -------------------------------------------------------

const quick = queryParam('quick') === '1';
const autoplay = queryParam('autoplay') === '1';
const speedMul = Math.max(1, Number(queryParam('speed') || 1) || 1);
const matchLength = quick ? QUICK_SECONDS : MATCH_SECONDS;

const state = {
  phase: 'title', // title | play | goal | end
  teams: createTeams(mulberry32(20261207)),
  ball: freshBall(),
  score: { home: 0, away: 0 },
  clock: matchLength,
  scorers: [],
  fireflies: makeFireflies(mulberry32(99)),
  particles: [],
  controlled: null,
  lastScorer: null,
  celebrationT: 0,
  autoplay,
  timeMs: 0,
  phaseT: 0, // ms spent in the current phase
  elapsed: 0, // seconds of match played
  goalFlash: 0,
};

resetForKickoff(state.teams, 'home');
state.ball.owner = state.teams.home.find((p) => p.role === 'FW');

// ?autostart=1 skips the title screen (used by the automated
// play-test so a full match can run with no input at all).
if (queryParam('autostart') === '1') {
  state.phase = 'play';
  state.phaseT = 0;
}

function updateDebug() {
  if (!debugEl) return;
  debugEl.textContent = JSON.stringify({
    phase: state.phase,
    score: `${state.score.home}-${state.score.away}`,
    clock: formatClockLine(state.clock),
    scorers: state.scorers.length,
    errors,
  });
}
window.__jungleCopa = { state, errors, updateDebug };

// ---- confetti ---------------------------------------------------------

function spawnConfetti(x, y, n = 140) {
  const colours = ['#ffd76a', '#ff5a6e', '#7ee081', '#9fd8ff', '#ffffff', '#ff9e57'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1 + Math.random() * 4;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 2,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.3,
      life: 1,
      color: colours[Math.floor(Math.random() * colours.length)],
    });
  }
}

function stepParticles() {
  for (const pt of state.particles) {
    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.vy += 0.12;
    pt.rot += pt.vr;
    pt.life -= 0.008;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0 && pt.y < CANVAS_H + 20);
}

// ---- goals and kickoffs ------------------------------------------------

function onGoal(scoringTeam) {
  state.score[scoringTeam]++;
  const kicker = state.ball.lastKicker;
  const who = scoringTeam === 'home' ? 'Jaguars' : 'Macaws';
  const num = kicker && kicker.team === scoringTeam ? kicker.number : 9;
  const minute = Math.floor(state.elapsed / 60) + 1;
  state.scorers.push(`${minute}:00 — ${who} #${num}`);
  state.lastScorer = `${who} #${num}`;
  state.phase = 'goal';
  state.phaseT = 0;
  state.celebrationT = 0;
  const gx = scoringTeam === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  spawnConfetti(gx, pitchCenterY(), 160);
  playGoalCheer();
  setCrowdExcitement(1);
  updateDebug();
}

function doKickoff(kickoffTeam) {
  const taker = resetForKickoff(state.teams, kickoffTeam);
  state.ball = freshBall();
  state.ball.owner = taker;
  state.phase = 'play';
  state.phaseT = 0;
  setCrowdExcitement(0.2);
  updateDebug();
}

function endMatch() {
  state.phase = 'end';
  state.phaseT = 0;
  state.ball.owner = null;
  playWhistle(3);
  setCrowdExcitement(0);
  updateDebug();
}

function restartMatch() {
  state.score = { home: 0, away: 0 };
  state.scorers = [];
  state.clock = matchLength;
  state.elapsed = 0;
  state.particles = [];
  state.lastScorer = null;
  doKickoff('home');
}

// ---- one fixed step (60 Hz) --------------------------------------------

function step(dtMs) {
  const dt = dtMs / 1000;
  state.timeMs += dtMs;
  state.phaseT += dtMs;

  if (state.phase === 'title') {
    // Idle sway: the two teams wait at their kickoff spots.
    if (input.confirmPressed || input.mouseClicked) {
      unlockAudio();
      startCrowd();
      playWhistle(1);
      doKickoff('home');
    }
    updatePlayersIdle();
  } else if (state.phase === 'play') {
    state.clock -= dt * speedMul;
    state.elapsed += dt * speedMul;
    updatePlayers(state, input, rng, 1);
    const event = stepBall(state.ball);
    if (event === 'goal-home') onGoal('home');
    else if (event === 'goal-away') onGoal('away');
    else if (event === 'post') playBounce();
    stepParticles();
    if (state.clock <= 0) {
      state.clock = 0;
      endMatch();
    }
  } else if (state.phase === 'goal') {
    state.celebrationT = state.phaseT / 1000;
    stepParticles();
    // The ball rests in the net while the crowd celebrates.
    if (state.phaseT >= GOAL_CELEBRATION_MS) {
      const conceding = state.lastScorer && state.lastScorer.startsWith('Jaguars') ? 'away' : 'home';
      doKickoff(conceding);
    }
  } else if (state.phase === 'end') {
    stepParticles();
    if (input.restartPressed || input.mouseClicked) {
      restartMatch();
    }
  }

  if (state.phase === 'play' && state.ball.owner) {
    // Keep the controlled player fresh even while dribbling.
  }
  consumeEdges(input);
}

// On the title screen the players just breathe; the ball sits still.
function updatePlayersIdle() {
  for (const team of [state.teams.home, state.teams.away]) {
    for (const p of team) {
      p.vx = 0;
      p.vy = 0;
    }
  }
}

// ---- screenshot mode ----------------------------------------------------
// ?shot=start|play|goal|end&seed=N draws one fixed scene and stops.
// No loop, no clock, no randomness beyond the seed — the same URL
// renders the same pixels every time.

const shotKind = queryParam('shot');
if (shotKind) {
  const seed = Number(queryParam('seed') || 1) || 1;
  const scene = buildShotScene(shotKind, seed);
  if (scene) {
    drawScene(ctx, scene, scene.timeMs);
    updateDebug();
    document.title = `Jungle Copa — shot ${shotKind} (seed ${seed})`;
  } else {
    document.title = 'Jungle Copa — unknown shot';
  }
} else {
  // ---- live game loop ---------------------------------------------------
  let last = performance.now();
  let acc = 0;
  const STEP_MS = 1000 / 60;

  function frame(now) {
    const elapsed = Math.min(100, now - last);
    last = now;
    acc += elapsed;
    let guard = 0;
    while (acc >= STEP_MS && guard < 5) {
      step(STEP_MS);
      acc -= STEP_MS;
      guard++;
    }
    drawScene(ctx, state, state.timeMs);
    if (Math.floor(state.timeMs / 500) !== Math.floor((state.timeMs - elapsed) / 500)) {
      updateDebug();
    }
    requestAnimationFrame(frame);
  }

  // The kickoff button is also clickable on the title screen.
  canvas.addEventListener('click', () => {
    unlockAudio();
  });
  updateDebug();
  requestAnimationFrame(frame);
}
