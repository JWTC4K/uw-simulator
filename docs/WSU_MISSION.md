# Side mission: Bring Back Husk

A co-op side mission for everyone on a campus. Rules live in `server/mission.js` (kind `wsu`) and run in the browser when playing alone, like the other side missions.

## Story beats

| Phase | Length | What happens |
|---|---|---|
| Find it | | "WSU" is spray painted on a plywood construction fence at one of four places, in crimson, with the usual "!" over it. The place changes each time. |
| `abduct` | 37 s | You stare at the paint. Husk walks up behind you and tilts his head. The light goes crimson, saucers marked WSU slide over the rooftops, beams pull students up, then Husk. A hatch opens: a WSU student leans out, says "Go Cougs", and the ship leaves. Husky buses land on jets, helicopters and fighter jets arrive, and a driver tells everyone to get on. |
| `brief` | 33 s | The formation above the storm: buses in the middle, jets and helicopters around them, all purple and gold. Title: "Pullman, Washington". Inside a bus, the plan. Everyone puts on a husky suit with repulsors and boot jets. The ramp opens. |
| `drop` | 51 s | Slow fall through the storm with the escort on both sides: 13 s of camera, then the player steers. Saucers come up to intercept and are shot with the palm repulsors. |
| `land` | 6 s | Everyone lands on Martin Stadium's grass in a three point landing. |
| `find` | up to 5 min | Search WSU for Husk. The scanner gets warmer and colder. He is held in a beam at one of several places. Ships patrol. |
| `carry` | up to 4 min | Someone frees Husk and carries him up to the buses. A hit on the carrier drops him. Any teammate can catch him or pick him up. Cougs can grab him too, and fly off with him until they are shot down. |
| `win` / `lose` | 17 s | Win: the bus flies home, the team paints over the wall with Husk, money and XP. Lose: the ships leave with Husk and the retry screen opens. |

## Rules

- Losing: the timer runs out, or a saucer carries Husk away for too long.
- Being hit costs suit power. At zero the suit reboots for a few seconds in place. Nobody is out of the mission.
- Ships get tougher with team size, by the same `tough()` as Rainier.
- The server owns: phase and clock, where Husk is and who has him, ship health, the score. Ship paths come from the seed and the clock, so they need no messages.

## Skipping scenes

More than half of the team has to vote, in every side mission with a scene. The screen shows the count. Someone who leaves no longer counts.

## The place

Real data: OpenStreetMap footprints, roads, paths and trees (ODbL), USGS aerial photographs and elevation (public domain). Built by `tools/make_wsu.py` into `public/data/wsu.*`. It loads only when the mission starts and is thrown away afterward. It sits far from UW in the same world, at `WSU.x`, `WSU.z`.

Hand-built because the map cannot describe them: the Bryan Hall clock tower, Martin Stadium, Beasley Coliseum's roof, the Stephenson towers.

## Out of scope

No real team logos are copied. "WSU" is plain lettering.
