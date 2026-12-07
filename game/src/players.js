// Jungle Copa — the players: teams, stamina, human control, and the AI
// that runs teammates and opponents (pressing, support runs, shooting,
// goalkeeping). No drawing here; this file only decides where feet go.

import {
  BALL,
  FORMATION,
  PITCH,
  PLAYER,
  TEAMS,
} from './config.js';
import {
  canTrap,
  clampToPitch,
  dribble,
  goalMouthBottom,
  goalMouthTop,
  kickBall,
  pitchCenterY,
} from './world.js';
import { playKick, playPass, playSave } from './audio.js';
import { moveVector, sprintHeld } from './input.js';

function makePlayer(teamKey, slot, rng) {
  const def = TEAMS[teamKey];
  const f = FORMATION[slot];
  return {
    id: `${teamKey}-${slot}`,
    team: teamKey,
    role: f.role,
    number: teamKey === 'home' ? slot + 1 : slot + 6,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    faceX: def.attackDir,
    faceY: 0,
    stamina: 70 + rng() * 30,
    sprinting: false,
    tackleTimer: 0,
    homeFx: f.fx,
    homeFy: f.fy,
    // Slight personal pace difference so players do not feel cloned.
    pace: 0.92 + rng() * 0.16,
  };
}

export function createTeams(rng) {
  const home = [];
  const away = [];
  for (let i = 0; i < 5; i++) {
    home.push(makePlayer('home', i, rng));
    away.push(makePlayer('away', i, rng));
  }
  return { home, away };
}

export function allPlayers(teams) {
  return [...teams.home, ...teams.away];
}

// Home position of a player, mirrored for the away team.
export function homeSpot(player) {
  const dir = TEAMS[player.team].attackDir;
  const fx = dir === 1 ? player.homeFx : 1 - player.homeFx;
  return {
    x: PITCH.x + fx * PITCH.w,
    y: PITCH.y + player.homeFy * PITCH.h,
  };
}

// Place both teams for a kickoff. The team that conceded (or the home
// team at the start) takes the kickoff from the centre spot.
export function resetForKickoff(teams, kickoffTeam) {
  for (const p of allPlayers(teams)) {
    const spot = homeSpot(p);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.faceX = TEAMS[p.team].attackDir;
    p.faceY = 0;
    p.stamina = Math.max(p.stamina, 60);
    p.tackleTimer = 0;
  }
  // The kickoff forward stands over the ball.
  const taker = teams[kickoffTeam].find((p) => p.role === 'FW');
  taker.x = PITCH.x + PITCH.w / 2 - TEAMS[kickoffTeam].attackDir * 22;
  taker.y = pitchCenterY();
  return taker;
}

// Move a player toward a target point at up to `speed`.
function steer(player, tx, ty, speed) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    return;
  }
  const want = Math.min(speed, d * 0.12);
  player.vx += ((dx / d) * want - player.vx) * 0.35;
  player.vy += ((dy / d) * want - player.vy) * 0.35;
  player.x += player.vx;
  player.y += player.vy;
  const moving = Math.hypot(player.vx, player.vy);
  if (moving > 0.3) {
    player.faceX = player.vx / moving;
    player.faceY = player.vy / moving;
  }
  clampToPitch(player);
}

// Speed a player can reach right now (sprint costs stamina).
function currentSpeed(player, sprinting) {
  const tired = player.stamina < PLAYER.tiredBelow;
  const base = sprinting && !tired ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  return base * player.pace * (tired ? 0.82 : 1);
}

function updateStamina(player, sprinting) {
  player.sprinting = sprinting;
  if (sprinting && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain);
  } else {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen);
  }
}

// The goal a team attacks: east (right) for home, west (left) for away.
export function attackGoalX(teamKey) {
  return teamKey === 'home' ? PITCH.x + PITCH.w : PITCH.x;
}

export function ownGoalX(teamKey) {
  return teamKey === 'home' ? PITCH.x : PITCH.x + PITCH.w;
}

// Shoot at the opposing goal, aiming for the far corner from the ball.
export function shootAtGoal(player, ball, rng) {
  const gx = attackGoalX(player.team);
  const cy = pitchCenterY();
  const farTop = player.y > cy ? goalMouthTop() + 14 : goalMouthBottom() - 14;
  const aimY = farTop + (rng() - 0.5) * 26;
  const angle = Math.atan2(aimY - ball.y, gx - ball.x);
  const dist = Math.hypot(gx - ball.x, aimY - ball.y);
  const power = Math.min(BALL.shotPower, 7 + dist * 0.012);
  const lift = dist > 260 ? 3.5 + rng() * 2 : 1.5 + rng();
  ball.lastTouch = player.team;
  ball.lastKicker = player;
  kickBall(ball, angle, power, lift);
  playKick(1);
}

// Pass to the teammate best aligned with `dirX/dirY` (or toward the
// goal when no direction is given). Returns the receiver or null.
export function passBall(player, ball, teammates, dirX, dirY) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === player) continue;
    const dx = mate.x - player.x;
    const dy = mate.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 30 || d > 620) continue;
    const align = (dx * dirX + dy * dirY) / (d || 1);
    const forward = (dx * TEAMS[player.team].attackDir) / (d || 1);
    const score = align * 2 + forward * 0.8 - d * 0.0012;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return null;
  // Lead the receiver slightly so the ball arrives at their feet.
  const tx = best.x + best.vx * 6;
  const ty = best.y + best.vy * 6;
  const angle = Math.atan2(ty - ball.y, tx - ball.x);
  const dist = Math.hypot(tx - ball.x, ty - ball.y);
  ball.lastTouch = player.team;
  ball.lastKicker = player;
  kickBall(ball, angle, Math.min(BALL.passPower, 4.5 + dist * 0.011), 0.4);
  playPass();
  return best;
}

// Decide what an AI-controlled player does this frame.
function aiStep(player, state, rng) {
  const { ball, teams } = state;
  const myTeam = teams[player.team];
  const oppTeam = teams[player.team === 'home' ? 'away' : 'home'];
  const owner = ball.owner;
  const weHaveIt = owner && owner.team === player.team;
  const speed = currentSpeed(player, false);

  if (player.role === 'GK') {
    // Guard the mouth: shuffle along the goal line with the ball,
    // and rush out when a loose ball rolls close.
    const gx = ownGoalX(player.team);
    const guardX = gx + (player.team === 'home' ? 26 : -26);
    const ballDist = Math.hypot(ball.x - player.x, ball.y - player.y);
    if (!owner && ballDist < 150) {
      steer(player, ball.x, ball.y, currentSpeed(player, true));
    } else {
      const ty = pitchCenterY() + (ball.y - pitchCenterY()) * 0.45;
      steer(player, guardX, ty, speed);
    }
    return;
  }

  if (owner === player) {
    // Dribbling: run at the goal, veering away from the nearest marker.
    const gx = attackGoalX(player.team);
    let ty = pitchCenterY() + (player.y - pitchCenterY()) * 0.55;
    let nearest = null;
    let nearestD = Infinity;
    for (const opp of oppTeam) {
      const d = Math.hypot(opp.x - player.x, opp.y - player.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = opp;
      }
    }
    if (nearest && nearestD < 90) {
      ty += player.y < nearest.y ? -70 : 70;
    }
    const distToGoal = Math.hypot(gx - player.x, pitchCenterY() - player.y);
    const sprint = distToGoal > 200 && player.stamina > PLAYER.tiredBelow;
    updateStamina(player, sprint);
    steer(player, gx - TEAMS[player.team].attackDir * 40, ty, currentSpeed(player, sprint));
    // Shoot when close and central, pass when crowded.
    if (distToGoal < 340 && Math.abs(player.y - pitchCenterY()) < 140 && rng() < 0.09) {
      shootAtGoal(player, ball, rng);
    } else if (nearest && nearestD < 55 && rng() < 0.1) {
      passBall(player, ball, myTeam, TEAMS[player.team].attackDir, 0);
    }
    return;
  }

  if (weHaveIt) {
    // Support run: push up-field and spread out for a pass.
    const spot = homeSpot(player);
    const push = 130 * TEAMS[player.team].attackDir;
    const tx = Math.max(PITCH.x + 40, Math.min(PITCH.x + PITCH.w - 40, spot.x + push));
    const ty = spot.y + (player.y < pitchCenterY() ? -30 : 30);
    steer(player, tx, ty, speed);
    return;
  }

  // Defending: the two closest outfielders press the ball, the rest
  // drop back toward their own goal and cover space.
  const outfield = myTeam.filter((p) => p.role !== 'GK');
  const sorted = [...outfield].sort(
    (a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y),
  );
  const pressing = sorted.indexOf(player) < 2;
  if (pressing) {
    const sprint = player.stamina > PLAYER.tiredBelow;
    updateStamina(player, sprint);
    steer(player, ball.x, ball.y, currentSpeed(player, sprint));
  } else {
    const spot = homeSpot(player);
    const tx = spot.x - TEAMS[player.team].attackDir * 40;
    steer(player, tx, spot.y, speed);
  }
}

// A defender close to the ball carrier can poke it loose.
function tryTackle(player, ball) {
  if (!ball.owner || ball.owner.team === player.team) return;
  const d = Math.hypot(player.x - ball.owner.x, player.y - ball.owner.y);
  if (d < 20) {
    player.tackleTimer++;
    if (player.tackleTimer > 14) {
      // Poke the ball loose, sideways.
      const angle = Math.atan2(player.y - ball.owner.y, player.x - ball.owner.x);
      ball.lastTouch = player.team;
      kickBall(ball, angle + (Math.random() - 0.5), 4.5, 0);
      player.tackleTimer = 0;
      playKick(0.6);
    }
  } else {
    player.tackleTimer = 0;
  }
}

// The human-controlled player: WASD/arrows + sprint, pass, shoot,
// and a mouse click to pass or shoot toward that spot.
function humanStep(player, state, input, rng) {
  const { ball, teams } = state;
  const mv = moveVector(input);
  const sprint = sprintHeld(input) && player.stamina > 0;
  updateStamina(player, sprint);
  const speed = currentSpeed(player, sprint);
  if (mv.x !== 0 || mv.y !== 0) {
    player.vx += (mv.x * speed - player.vx) * 0.35;
    player.vy += (mv.y * speed - player.vy) * 0.35;
    player.x += player.vx;
    player.y += player.vy;
    const moving = Math.hypot(player.vx, player.vy);
    if (moving > 0.3) {
      player.faceX = player.vx / moving;
      player.faceY = player.vy / moving;
    }
    clampToPitch(player);
  } else {
    player.vx *= 0.8;
    player.vy *= 0.8;
  }

  if (ball.owner !== player) return;

  if (input.shootPressed) {
    shootAtGoal(player, ball, rng);
    return;
  }
  if (input.passPressed) {
    const dirX = player.faceX;
    const dirY = player.faceY;
    passBall(player, ball, teams[player.team], dirX, dirY);
    return;
  }
  if (input.mouseClicked) {
    const dx = input.clickX - ball.x;
    const dy = input.clickY - ball.y;
    const d = Math.hypot(dx, dy);
    if (d > 12) {
      const gx = attackGoalX(player.team);
      const nearGoal = Math.hypot(gx - input.clickX, pitchCenterY() - input.clickY) < 190;
      if (nearGoal) shootAtGoal(player, ball, rng);
      else passBall(player, ball, teams[player.team], dx / d, dy / d);
    }
  }
}

// Pick the home outfield player who should be human-controlled:
// nearest to the ball, switching when possession changes.
export function pickControlled(teams, ball, current) {
  const homeOut = teams.home.filter((p) => p.role !== 'GK');
  if (ball.owner && ball.owner.team === 'home' && ball.owner.role !== 'GK') {
    return ball.owner;
  }
  let best = homeOut[0];
  let bestD = Infinity;
  for (const p of homeOut) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  // Avoid flickering between two equally close players.
  if (current && Math.hypot(current.x - ball.x, current.y - ball.y) < bestD + 24) {
    return current;
  }
  return best;
}

// One frame of player logic for the whole match.
export function updatePlayers(state, input, rng, dt = 1) {
  const { teams, ball } = state;

  // Trapping: a loose ball close to a player, slow enough, is theirs.
  if (!ball.owner) {
    for (const p of allPlayers(teams)) {
      if (canTrap(p, ball)) {
        ball.owner = p;
        ball.lastTouch = p.team;
        break;
      }
    }
  }

  // Goalkeeper save: a fast ball near the keeper is parried away.
  for (const p of allPlayers(teams)) {
    if (p.role !== 'GK') continue;
    if (ball.owner) continue;
    const speed = Math.hypot(ball.vx, ball.vy);
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (speed > 5 && d < 34 && ball.z < 20) {
      const angle = Math.atan2(ball.y - pitchCenterY(), ball.x - p.x);
      const out = p.team === 'home' ? 0 : Math.PI;
      kickBall(ball, out + (Math.random() - 0.5) * 0.9, 6.5, 1.5);
      ball.lastTouch = p.team;
      playSave();
    }
  }

  const controlled = state.autoplay
    ? null
    : pickControlled(teams, ball, state.controlled);
  state.controlled = controlled;

  for (const p of allPlayers(teams)) {
    if (p === controlled) {
      humanStep(p, state, input, rng);
    } else {
      aiStep(p, state, rng);
    }
    tryTackle(p, ball);
  }

  // Dribbling keeps the ball glued to its owner's feet.
  if (ball.owner) {
    dribble(ball, ball.owner, dt);
  }
}
