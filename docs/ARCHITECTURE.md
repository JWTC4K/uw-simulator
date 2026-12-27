# Architecture

How UW Simulator is put together, for people who want to change it.

## The short version

- The **game** (`src/`) is TypeScript with Three.js for drawing and Rapier for physics. Vite builds it into static files.
- The **server** (`server/`) is one Node process, with Express for the files and Socket.IO for multiplayer. It keeps everything in memory. There is no database.
- The **campus** (`public/data/`) was made ahead of time from open map data by the scripts in `tools/`.

Units are metres. `x` points east, `z` points south and `y` is up. Angles are in radians.

## Online and alone run the same rules

The rules of everything shared are plain JavaScript files in `server/` with no idea who is calling them:

`race.js` · `kitchen.js` · `football.js` · `barber.js` · `pizza.js` · `mission.js` · `pals.js` · `royale.js` · `toss.js`

Online, the server runs them and sends out the state. When you play alone, your browser imports the same file and runs it itself. Each has a `.d.ts` beside it so the game gets types. If you add a shared activity, follow this pattern and solo play comes free.

## Folders

### `src/`

| Folder | What is in it |
|---|---|
| `main.ts` | Starts everything and runs the frame loop |
| `core/` | Shared context `G` (`ctx.ts`), input, asset loading, saving, drawing effects |
| `world/` | Streaming terrain, buildings, trees, sky, landmarks, The Ave |
| `player/` | Walking, jumping, wall runs and the camera |
| `vehicles/` | Skateboard, scooters, bikes, cars, buses, traffic |
| `npc/` | Students, geese, hair, emotes, pets |
| `game/` | Money, jobs, kitchens, football, races, barbershop, shop, security |
| `mission/` | Rainier Erupts, Gubby's 20 Cups, A Seat in Odegaard, Peaks and Professors, Bring Back Husk and the errands |
| `titan/` | The Tumbling |
| `chess/`, `mog/` | Chess and mog battles |
| `hero/`, `pals/`, `undead/` | Siddarth; Husk and Bob; Jimmy |
| `ragdoll/` | Falling over |
| `net/` | Connection, movement packets, other players, voice |
| `ui/` | Title screen, phone, map, chat, settings |
| `audio/` | Sound and music |

`G` in `src/core/ctx.ts` holds one instance of each system, such as `G.player`, `G.net` and `G.econ`. Systems find each other through it.

### `server/`

| File | Job |
|---|---|
| `index.js` | Web server, security headers, request limits, `/health` |
| `config.js` | Settings from the environment, listed in `.env.example` |
| `lobby.js` | Puts players on campuses, invite codes, the waiting line |
| `campus.js` | One campus: who is there and what they are doing |
| `sockets.js` | Receives messages and limits how often they may come |
| `validate.js` | Cleans names, chat, looks and everything else players send |
| `move.js`, `ground.js`, `grid.js` | Checks movement against the real terrain |
| `duel.js` | Passes on chess and mog battles between two players |
| `courses.js` | Race courses |

## A frame

`main.ts` splits the time since the last frame into one to four physics steps of at most about 20 ms each, updates every system, then draws. Multiply anything that changes over time by `dt`, so it behaves the same at every frame rate.

## Multiplayer

1. The browser sends its position as a 28 byte packet, up to 12 times a second (`src/net/proto.ts`).
2. `server/move.js` checks speed, height, jumps and flight. A player who fails is moved back, and repeated failures end the connection.
3. The server sends everyone's packets to the campus.
4. `src/net/others.ts` draws other players slightly in the past and smooths between packets.

Buses, events and the weather need no messages at all. They are worked out from the server's clock, so every browser gets the same answer.

Some things are yours alone: the crowd, street traffic, the 45 second job shifts, security and your money. The server does not know how much money you have. It only matters on your own screen.

## The Loop

`src/world/loop/` holds the light rail. `ops.ts` works out where every train is from the clock alone, so nothing needs sending over the network. `Station` extends `Indoor`, the class shared with the libraries, and `Loop` owns the tunnel, the trains and the player while aboard. The buildings in the street are landmarks made in `heads.ts`; the ground shader leaves out the ground inside them. More in [THE_LOOP.md](THE_LOOP.md).

## Saving

Your character is stored in IndexedDB and your settings in localStorage, in your own browser. The server stores nothing after you leave.

## The map

The finished map is in the repository, so you only need this to rebuild it. Python 3 is required. Run from the project folder, in this order:

1. `tools/fetch_gis.py`, `tools/fetch_lidar.py` and `tools/fetch_imagery.py` download the sources.
2. `tools/process.py` writes `public/data`.
3. `tools/apply_looks.py`, `tools/apply_roofs.py` and `tools/apply_signals.py` add facades, roofs and traffic lights.
4. `tools/clear_roads.py`, `tools/clear_overlaps.py` and `tools/clear_clipping.py` move things that overlap.
5. `tools/build_credits.py` updates the Credits page.

Building heights come from lidar flown in 2021. Newer buildings use the number of floors in OpenStreetMap. [BUILDINGS.md](BUILDINGS.md) and [MAP_CHECKLIST.md](MAP_CHECKLIST.md) say how each part was checked.

## Tests

`npm test` runs the `*.test.ts` files in `tests/`, then the kitchen, football and server tests. The server tests start a real server and connect real sockets. `node tests/bots.mjs 20 ABCD` sends walking bots to a running server, which is handy for load and for company.

## Older notes

[PROJECT_STATUS.md](PROJECT_STATUS.md) and [HANDOFF.md](HANDOFF.md) are the working notes from when the game was built. They go deeper, and parts are out of date.
