# Deep Relay — five divers, three abyssal relays, enemy intent you can read

A turn-based tactics game in three chapters for the browser. Five divers —
Rigger, Cutter, Sonar, Lantern and Medic — hold three relay stations on the
abyssal plain against the noise-born: Noise Husks, Stingers, Spitters,
Sirens and Pressure Brutes. Every enemy telegraphs its exact target and
damage before it moves: read the intent lines, then break them.

## How to play

Open `game/index.html` in a desktop browser (works offline, no build step).

- You land on a mission briefing: the three relays and their objectives,
  the three-step controls, and a NORMAL / HARD pick (HARD: foes +2 ATK,
  +20% HP). Press START DIVE (or Enter) to begin. In game, the top ribbon
  always shows the live objective and progress, and the coach bar under
  the board names your next step with ready-diver pips.
- Click a diver, then a blue tile to move (the number is the terrain cost).
- Red-ringed enemies are in range — hover for the damage forecast and counter.
  The forecast explains itself: clash +4 against favoured prey, flank +2 with
  an ally opposite, support +1 per adjacent ally, kelp concealment −3 vs ranged.
- Each diver moves once and acts once per round, in any order. WAIT (W) braces
  for +4 DEF and +3 HP; UNDO (U) takes back a move; DANGER (D) paints every
  tile the enemy can strike next phase.
- ✦ Skill button (or Q): Bulkhead guard, Cutting Line, Sonar Pulse (slows),
  Flare Nova (burns), Mend (heals and cleanses). Skills cool down for 3 rounds.
- Status effects stack the fight: burn, acid (−2 DEF), hex (−3 ATK),
  slow (−2 MOVE, no counter), mark (+2 damage taken).
- The noise-born fight back with skills of their own — Brute shockwaves shove
  your line apart, Sirens hex your strongest diver, Spitters melt armour,
  Stingers dash, Husks swarm — and the whole pack focus-fires one diver,
  ringed FOCUS. Solid intent lines show exact incoming damage.
- Terrain fights too: kelp conceals, rock shelves grant ranged units +1 range,
  wrecks can be salvaged once (+6 HP), sonar beacons heal and bank charge,
  and thermal vents ERUPT every 3rd round (telegraphed the round before).
- Three relays, three objectives: rout the Broken Relay, charge the Kelp
  Hollow beacon (end 3 turns on it, ambush incoming), then behead the
  Pressure Prime — who enrages and sheds husks as he weakens.
- END TURN (or Space) hands over to the enemy — while divers are still
  ready it asks twice, so a stray click never wastes a round. Tab cycles
  divers, arrows + Enter play by keyboard, N toggles HARD mode (restarts
  the map, with a banner saying so). Every map ends on a debrief panel:
  rounds, silenced, divers standing, difficulty — and an S/A/B/C dive
  rating at the finale. Kills, warnings and wins each have their own
  sound cue; a silenced noise-born flashes gold, a fallen diver red.

## Structure

- `game/src/data.js` — terrain, unit kinds, status effects and the three maps.
- `game/src/audio.js` — WebAudio beeps and layered sound cues.
- `game/src/main.js` — rules, enemy AI, rendering, input, briefing and debrief.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output`
  and writes the dossier with the vendored make.fun library.
- `screenshots/` — real renders of the game (`?shot=briefing|cover|skill|kelp|victory`).

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xiaobaiguyu/deep-relay/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xiaobaiguyu/deep-relay/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
