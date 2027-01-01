# Lanka

A browser party platformer in which up to 10 friends, or strangers who meet in a Public Session, race across a shared map that they fill with traps between runs. Terms are defined in [GLOSSARY.md](GLOSSARY.md), decisions in [docs/adr/](docs/adr/).

## Develop

You need Node.js 22.18 or newer.

```sh
npm install
npm run dev        # http://localhost:3000, restarts and reloads on changes
```

Set `PORT` to use another port. To play with yourself, open the Session's link in a private window or another browser: a second tab of the same browser takes over your Player.

## Test

```sh
npm run typecheck
npm test                # fake Players against a real server, and the browser's prediction
npm run test:browser    # builds the client, then plays in two real pages
```

The browser test needs Chromium once: `npx playwright install chromium`.

Tests start the server in-process on a free port with `TestServer` and connect `FakePlayer`s to it. Time moves only when a test calls `server.clock.advance(ms)`, and randomness is seeded.

## Code

```text
src/
├── shared/                 # runs in both the server and the browser, and depends on neither
│   ├── protocol.ts         # every WebSocket message
│   ├── items/              # what Items do, one file each, and where they may be placed
│   ├── maps/               # every Map, drawn with letters, one file each
│   └── simulation/         # the Run in fixed steps: run.ts steps everything, movement.ts one Player,
│                           # carrying.ts what moving solids do to them, machines.ts lifts, presses,
│                           # updrafts and lava, tuning.ts holds the values to tune
├── server/
│   ├── startServer.ts      # HTTP, health check, WebSocket, shutdown
│   ├── Connection.ts       # one browser: validation, limits, entering a Session
│   ├── Session.ts          # the Players under one code, and the current phase
│   ├── PublicSessions.ts   # the list of Public Sessions, and who is looking at it
│   ├── Match.ts            # the points, and which phase follows which
│   ├── scoring.ts          # what a Run is worth
│   └── phases/             # one file per phase of a Session
└── client/
    ├── main.ts             # picks the screen for the current phase, and reconnects
    ├── savedPlace.ts       # remembers the secret token that leads back to a Session
    ├── screens/            # HTML screens, and the one that holds the game
    ├── netcode/            # predicts the own Player, as far ahead as the measured delay asks for,
    │                       # and replays the others smoothly
    ├── sound/              # every sound, made in code, and the mute button's memory
    ├── fonts/              # the two pixel fonts, with their licences
    ├── backdrop.ts         # the empty Map behind the pages
    └── game/               # Phaser scenes and drawing, with one file per Item in items/
        ├── looks/          # what sets the Maps apart: ground, pit and what is far behind
        └── pixels/         # the pixel art they share: colours, terrain, scenery, fire, text
tests/
├── server/                 # through the WebSocket protocol
├── client/                 # prediction under network delay
├── browser/                # the smoke test
└── support/                # TestServer, TestRun, FakePlayer, ManualClock, delayedRun for a slow network,
                            # and findWay, which looks for a way to the finish
```

- **New message:** add it to `protocol.ts`; a message from the browser also needs a parser in `parseClientMessage.ts`.
- **Disconnecting:** during a Match a Player keeps their place, marked `away`, until the Lobby. A phase handles this in `playerLeft` and `playerReturned`. With nobody connected, a Match waits at the end of the phase (`session.moveOn`). The token of a Player goes to themselves only, never into a view or a log.
- **Leaving for good:** whoever presses Leave, or is removed by the Host, loses their place at once, in any phase (`session.giveUpPlace`). Phases hear of it in `playerLeft` too. Their Items stay, so an `ownerId` can belong to nobody in the Session.
- **Public Sessions:** a browser that sends `list` gets the list whenever it changes, until it enters a Session. What it shows of each Session is `session.publicView()`.
- **Idle Players:** `RunPhase` lets whoever presses nothing for `IDLE_SECONDS` die. A test with a longer Run has to press something in between.
- **New phase:** add its view to `PhaseView`, a file in `server/phases/`, its place in `Match.ts`, and its screen to `screenFor` in `client/main.ts`.
- **Pixel art:** everything on the Map is painted in code on one grid, where a cell is 16 by 16 pixels. Paint an `Art` once with `texture` or `frames`, take the colours from `pixels/palette.ts`, and move things with `snap`. Only Traps are striped red and white.
- **New Map:** draw it with letters in `shared/maps/` and list it in the `catalogue.ts` there, then give it a look in `client/game/looks/looks.ts`. `drawnMap` explains the letters. The Lobby makes its picture by itself. List its ways to the finish in `maps.test.ts`, which checks that each of them can be finished. It can have several finishes. If nobody can get across without building, set `needsPlatforms`, and every Offer has a Platform in it until somebody finishes for the first time. See `canyon.test.ts`.
- **Reach of a jump:** about 3 cells up and 5 across. Leave it easier than that where Items will be in the way.
- **New Scenery:** add its name to `SCENERIES` in `protocol.ts` and paint it in `pixels/scenery.ts`, and for the Sky Islands in `looks/backdrops.ts`. The server picks one at random for each Match, so everyone in it sees the same.
- **New Item:** describe it in `shared/items/definitions/` and list it in `catalogue.ts`, then draw it in `client/game/items/` and list it in `drawings.ts`. The Building Phase, placing and scoring need no change.
- **Firm Items:** set `isFirm` if its solids never move or vanish. Coatings can only lie on those, and a Path ends at them. Anything else solid stops a Projectile only while it is in the way.
- **New coating:** set `isCoating`, say what it does to Players in `shared/items/coatings.ts`, and give it a look in `drawCoatings.ts`.
- **Portals:** each is an Item of its own. `linkPortals` pairs them up whenever one is placed or removed, and stores where each leads as its `exit`.
- **Rare Items:** `maxOnMap` limits how many of a type there can be. `drawOffers` leaves it out of the Offers once there is no room.
- **New Trap that fires:** give its definition `fires`, and `shared/items/projectiles.ts` does the rest: the Path, mirrors, obstacles and deaths. See `laser.ts` and `drawLaser.ts`.
- **New Combo:** describe it in `shared/items/combos/` and list it in the `catalogue.ts` there, then draw it in `client/game/items/` and list it in `comboDrawings.ts`. Finding its parts, the preview and sharing the points need no change.
- **New sound:** describe its wave in `client/sound/sounds.ts`, and play it in `RoundScene`. `RunEvents` tells what has just happened in a Run.
- **Simulation:** the browser repeats every step the server takes, so a step may depend only on its arguments. Avoid functions like `Math.sin`, whose results can differ between browsers.
- **Testing a Run:** `TestRun` starts one on a Map drawn in the test, with the Items the test asks for, and plays it in steps.
- Node runs the TypeScript directly, so imports need their `.ts` extension, and syntax that generates code, such as `enum`, is not available.

## Deploy on Coolify

One container serves the page and the WebSocket on port 3000, with a health check at `/health`.

1. In Coolify, add a resource from this Git repository and choose **Docker Compose** as the build pack. The file is `/compose.yaml`.
2. Set the domain of the `lanka` service with the container's port, for example `https://lanka.example.com:3000`. Players open it without the port. Coolify's proxy provides HTTPS and passes WebSockets through.
3. Turn off **Auto Deploy** in the resource's advanced settings, so that nothing is deployed before its checks pass.
4. Deploy once by hand. After that, GitHub Actions deploys every merge.

### Automatic deployment

On every push to `main`, [`deploy.yml`](.github/workflows/deploy.yml) runs all checks of [`ci.yml`](.github/workflows/ci.yml) again, tells Coolify to deploy, waits until it has finished, and checks that the page and `/health` answer. It can also be started by hand from the Actions tab.

In GitHub, create the environment `production` (Settings → Environments) with:

| Kind | Name | Value |
| --- | --- | --- |
| Variable | `COOLIFY_URL` | the address of Coolify, such as `https://coolify.example.com` |
| Variable | `COOLIFY_RESOURCE_UUID` | the UUID of the resource, from its address in Coolify |
| Variable | `APP_URL` | the public address of the game, without the port; without it, the final check is skipped |
| Secret | `COOLIFY_TOKEN` | a Coolify API token with the `deploy` permission; the API must be enabled in Coolify's settings |

Label a pull request `skip-deploy` before merging it to leave production as it is, for example while friends are playing.

### Running it

Run only one instance: Sessions live in its memory. A redeploy therefore ends every Session, and connected Players are told so.

`compose.yaml` publishes no port on the server, so it does not matter if 3000 is taken there.

To try the same container on your own computer, run this and open <http://localhost:3000>:

```sh
docker compose -f compose.yaml -f compose.local.yaml up --build
```

If 3000 is taken on your computer, set the environment variable `LANKA_PORT` to another port.
