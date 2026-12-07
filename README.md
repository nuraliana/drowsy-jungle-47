# 🌿 Jungle Copa

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/nuraliana/drowsy-jungle-47/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/nuraliana/drowsy-jungle-47/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Five-a-side football in a rainforest clearing at golden hour. The
**Jaguars** take on the **Macaws** on a lush striped pitch with a
waterfall roaring behind the east goal and fireflies drifting over the
touchlines. Three minutes, no mercy — most goals when the clock hits
0:00 lifts the Copa.

## Play it

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network, no build step, no downloaded assets: all
art is drawn procedurally on canvas and all sound is synthesised with
WebAudio.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move your player (the ringed one) |
| Space / J | Shoot at the waterfall goal |
| K / X | Pass to a teammate |
| Shift | Sprint (drains stamina) |
| Click the pitch | Pass — or shoot — toward that spot |
| Enter | Kick off |
| R | Play again after full time |

## The match

- **5v5** — a keeper, two defenders and two forwards a side.
- **AI teammates and opponents** — pressing, support runs, tackles,
  and a keeper who rushes out and parries shots.
- **Passing, shooting, stamina** — sprinting drains the green bar;
  a tired player cannot sprint and a moving ball beats a set defence.
- **Goals, scoreboard and clock** — the scoreboard shows JAG vs MAC
  and the countdown; a goal brings confetti, a crowd roar and a
  celebration before the conceding team kicks off again.
- **Full time** — the result screen lists every scorer, then offers
  a rematch.

## Deterministic screenshots

The entry's screenshots are fixed renders of the game itself:

- `?shot=start&seed=1` — title screen, teams lined up for kickoff
- `?shot=play&seed=1` — open play, a Jaguar driving at the box
- `?shot=goal&seed=1` — the goal celebration under the waterfall
- `?shot=end&seed=1` — full time, 3–2, scorers listed

The same URL always renders the same pixels.

## Files

- `game/index.html` — the page, a 1280×480 canvas
- `game/src/config.js` — pitch, teams, physics and palette constants
- `game/src/random.js` — seeded RNG and query helpers
- `game/src/audio.js` — WebAudio synth: kicks, whistle, crowd
- `game/src/input.js` — keyboard and mouse
- `game/src/world.js` — ball physics, goals, kickoffs, fireflies
- `game/src/players.js` — teams, stamina, human control and AI
- `game/src/render.js` — all procedural canvas drawing
- `game/src/shots.js` — the deterministic screenshot scenes
- `game/src/main.js` — state machine, match clock, game loop
- `main.ts` — the hand-in program (Node 22, standard library only)
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged

## Licence

MIT — see [LICENSE](LICENSE).
