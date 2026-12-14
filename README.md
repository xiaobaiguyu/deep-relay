# Deep Relay — last shift of the abyssal relay

A turn-based tactics game for the browser. Five divers — Rigger, Cutter, Sonar,
Lantern and Medic — hold three relay stations on the abyssal plain against the
noise-born: Noise Husks, Stingers, Spitters, Sirens and Pressure Brutes.

## How to play

Open `game/index.html` in a desktop browser (works offline, no build step).

- Click a diver, then a blue tile to move (the number is the terrain cost).
- Red-ringed enemies are in range — hover for the damage forecast and counter.
- Each diver moves once and acts once per round, in any order.
- ✦ Skill button (or Q): Bulkhead guard, Cutting Line, Sonar Pulse, Flare Nova, Mend.
  Skills cool down for 3 rounds.
- END TURN (or Space) hands over to the enemy. Tab cycles divers, arrows + Enter
  play by keyboard, Esc cancels.
- Terrain matters: kelp and wrecks give cover, rock shelves boost attack,
  thermal vents burn 3 HP a round, sonar beacons heal 5, trenches block movement.
- Dashed coral lines telegraph which diver each enemy is hunting.
- Clear all three relays. Divers gain levels between maps.

## Structure

- `game/src/main.js` — the whole game: data, rules, enemy AI, rendering, input.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output`
  and writes the dossier with the vendored make.fun library.
- `screenshots/` — real renders of the game (`?shot=cover|battle|skill|victory`).

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xiaobaiguyu/deep-relay/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xiaobaiguyu/deep-relay/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
