# Game Idea

> These are the original notes. Later decisions replace parts of them: see `GLOSSARY.md`, `docs/adr/` and the first-version spec in the GitHub issues.

Working title: **Chain Reaction** (placeholder)

A 2D multiplayer platformer that runs in the browser, for up to about 10 players. Everyone races to the end of the level, and between rounds players build traps to stop each other. Inspired by Ultimate Chicken Horse, with its own twist: **traps combine with each other**.

## Status of these notes

**Decided**
- 2D, browser-based, multiplayer, around 10 players
- Players must reach the end of the level
- Players place traps between rounds
- Finishing a round gives a lot of points; a kill with your own trap gives fewer
- No ghosts or replays of previous runs

**Proposed, still open**
- Everything else below, including trap combinations, dead players controlling traps, all numbers and the tech stack

## Round flow

1. **Build:** each player places one part on the map (about 15 seconds).
2. **Run:** everyone runs at the same time and tries to reach the finish (about 45 seconds).
3. **Score:** points are awarded and the standings are shown.
4. Repeat. Traps stay on the map, so it gets more dangerous each round.

## Scoring

Reaching the finish is the main way to win. Trap kills are a bonus, not a replacement for running well.

| Event | Points (starting values to tune) |
|---|---|
| Reach the finish | 100 |
| Kill a player with your trap | 20 |
| Kill with a combined trap | 20, split between everyone who contributed a part |
| Die to your own trap | 0 |

Watch in playtests: with 10 players, one trap can kill several people in a round. At these values, five kills equal one finish, so a per-round cap on kill points may be needed.

## Trap combinations

Each part is simple on its own but reacts with parts near it. Players discover the combinations themselves.

| Parts | Result |
|---|---|
| Fan + flamethrower | Firestorm |
| Saw + spring | Saw that bounces around the map |
| Water + electricity | Electrified puddle |
| Ice + conveyor belt | Catapult |
| Magnet + spikes | Spikes that fly at players |
| Portal + any trap | Trap also hits at the other end of the portal |

This creates a choice: build on someone else's trap and share the points, or build alone and keep them all.

## Dead players control traps

A player who dies takes over a trap and triggers it manually against those still alive. Each use has a cooldown. This keeps everyone involved until the round ends.

## Keeping the level beatable

- No building near the start and the finish.
- Sometimes a player gets a bomb instead of a trap, which clears part of the map.

## Joining a game

One player creates a room and shares a code or link. Others join without registering. The host can also open the room to everyone, who then find it in a list.

## First prototype

- One map
- Rooms with a join code
- Basic running and jumping
- Build, run and score phases
- 5 parts: fan, fire, saw, spring, ice
- 3 combinations: fan + fire, saw + spring, and one to be chosen that uses ice (ice + conveyor belt needs a sixth part)

Add next, once the core is fun: dead players controlling traps, then more parts, combinations and maps.

## Suggested tech

- TypeScript
- Phaser for the game client
- Node.js server with WebSockets

## Open questions

- Final name
- Final point values, and whether kill points are capped
- How a match ends: fixed number of rounds or a target score
- Whether everyone picks from the same parts or gets random ones
- Whether players collide with each other
- What happens when nobody, or everybody, reaches the finish
- Which ice combination goes into the prototype
- Visual style and theme
- Mobile support
