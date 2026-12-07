// Jungle Copa — shared constants for the whole game.
// The pitch is a rainforest clearing at golden hour: 1280x480 canvas,
// a waterfall behind the east goal, fireflies over the touchlines.

export const CANVAS_W = 1280;
export const CANVAS_H = 480;

// Heads-up display strip at the top of the canvas.
export const HUD_H = 56;

// Pitch rectangle (the grass), inside the jungle frame.
export const PITCH = {
  x: 64,
  y: 84,
  w: 1152,
  h: 336,
};

// Goal mouths: centred on the pitch's vertical middle.
export const GOAL_HALF = 58; // half the mouth height
export const GOAL_DEPTH = 26; // how far the net sticks out past the line
export const POST_R = 5;

// Match length in seconds (3 minutes of fast jungle football).
export const MATCH_SECONDS = 180;
// Short match used by ?quick=1 for automated play-testing.
export const QUICK_SECONDS = 24;

// Ball physics.
export const BALL = {
  r: 9,
  friction: 0.985, // ground roll per frame (60 fps)
  airFriction: 0.995,
  maxSpeed: 13,
  gravity: 0.55, // pulls a lifted ball back to the grass
  trapRadius: 26, // a player this close can trap a slow ball
  kickPower: 8.5,
  passPower: 7.2,
  shotPower: 13.5,
};

// Player movement.
export const PLAYER = {
  r: 15,
  walkSpeed: 2.6,
  sprintSpeed: 4.3,
  accel: 0.55,
  staminaMax: 100,
  sprintDrain: 0.55, // per frame while sprinting
  staminaRegen: 0.22, // per frame while not sprinting
  tiredBelow: 25, // below this, sprinting stops working
};

// How long a goal celebration lasts before the next kickoff.
export const GOAL_CELEBRATION_MS = 3200;
export const KICKOFF_PAUSE_MS = 900;

// The two teams. Jaguars attack east (right), Macaws attack west (left).
export const TEAMS = {
  home: {
    key: 'home',
    name: 'JAGUARS',
    short: 'JAG',
    shirt: '#f5b301',
    shorts: '#1d5c2e',
    socks: '#f5b301',
    skin: '#8a5a3b',
    attackDir: 1,
  },
  away: {
    key: 'away',
    name: 'MACAWS',
    short: 'MAC',
    shirt: '#d92638',
    shorts: '#123a6b',
    socks: '#d92638',
    skin: '#6b4423',
    attackDir: -1,
  },
};

// Starting formation (relative offsets from each team's own goal line).
// Roles: GK, DF, DF, FW, FW — five a side.
export const FORMATION = [
  { role: 'GK', fx: 0.05, fy: 0.5 },
  { role: 'DF', fx: 0.28, fy: 0.28 },
  { role: 'DF', fx: 0.28, fy: 0.72 },
  { role: 'FW', fx: 0.52, fy: 0.32 },
  { role: 'FW', fx: 0.52, fy: 0.68 },
];

// Golden-hour palette for the jungle clearing.
export const PALETTE = {
  skyTop: '#ffcf7d',
  skyMid: '#ff9e57',
  skyLow: '#e86a4e',
  canopyDark: '#12351f',
  canopyMid: '#1d5c2e',
  canopyLight: '#2e7d3f',
  grassA: '#3f9e4d',
  grassB: '#379144',
  line: 'rgba(255,255,255,0.85)',
  dirt: '#8a6a42',
  waterTop: '#bfe9ff',
  waterMid: '#5fb8d9',
  waterLow: '#2f7ea6',
  firefly: '#ffe98a',
};
