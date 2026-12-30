# The Loop

The Loop is the light rail of UW Simulator: two underground stations, University of Washington and U District, and the twin tunnel between them. The name and the signs are fictional. The places are modelled on Seattle's real stations and tunnels.

## What is there

| | University of Washington | U District |
|---|---|---|
| Street | Glass hall beside Husky Stadium, joined to the footbridge over Montlake Boulevard | Granite headhouses at NE 43rd Street and near NE 45th Street, both on Brooklyn Avenue |
| Down | Street or bridge, upper mezzanine, blue chamber, lower mezzanine, platform | Lobby, mezzanine hung in the big hall, platform |
| Depth of the platform | 30 m below the street doors | 21.5 m below the south doors, 25 m below the north doors |
| Look | Dark perforated panels lit from behind | White corrugated ceiling, leaning walls, orange and blue light |

Both can be walked from the pavement to the train without a loading screen. Each has two elevators, moving stairs in both directions, ticket machines, card readers, benches, departure boards and warning strips.

Tickets are $3. Boarding without a tap costs $5, or a warning when there is no money.

## Trains

Five four-car trains run on one timetable computed from the clock (`ops.ts`), so everybody online sees the same trains. They leave every 2 min 19 s in each direction, much more often than the real 8 to 10 minutes. The part of the trip beyond the map is time in the timetable only: a train goes on into the dark tunnel, and comes back from the other direction later.

A player who stays aboard past the last station is set down at that station again.

## Code

| File | Holds |
|---|---|
| `src/world/loop/line.ts` | The surveyed tracks, their heights, the two stations' places |
| `src/world/loop/ops.ts` | Timetable, speed limits, doors |
| `src/world/loop/train.ts` | The car, inside and out |
| `src/world/loop/loop.ts` | Tunnel, trains, riding |
| `src/world/loop/station.ts` | What happens in a station: moving stairs, elevators, fares, boards |
| `src/world/loop/people.ts` | Passengers |
| `src/world/loop/heads.ts` | The buildings in the street and the openings in the ground |
| `src/world/loopuw/`, `loopud/`, `loopline/` | Plans and rooms of the stations and the tunnel |

After any change to a station, its lamps or colours, run `node tools/bake_library.mjs loopuw 128`, `loopud 128` or `loopline 128`. If the plan and `light.bin` do not match, the station stays shut and the console says why.

`node tests/run.mjs loop` checks the timetable: nothing jumps, trains keep apart, doors meet the platform, boards tell the truth.

## Sources

Used for measurements, layout and materials. No picture from them is in the game.

- Tracks, entrances and buildings: [OpenStreetMap](https://www.openstreetmap.org/) (ODbL)
- U District station: [LMN in Metalocus](https://www.metalocus.es/en/news/a-vibrant-station-public-art-and-sustainable-design-u-district-station-lmn-architects), [AIA Washington Council](https://aiawa.org/u-district-station), [Wikipedia](https://en.wikipedia.org/wiki/U_District_station)
- University of Washington station: [ArchDaily](https://www.archdaily.com/886188), [Divisare](https://divisare.com/projects/376390), [Wikipedia](https://en.wikipedia.org/wiki/University_of_Washington_station)
- Tunnels: [University Link](https://en.wikipedia.org/wiki/University_Link_tunnel), [Northgate Link](https://en.wikipedia.org/wiki/Northgate_Link_tunnel)
- Cars: [Siemens S700](https://en.wikipedia.org/wiki/Siemens_S700_and_S70)
- Service: [1 Line](https://en.wikipedia.org/wiki/1_Line_(Sound_Transit))
- Photographs: Wikimedia Commons categories "U District station", "University of Washington (Link station)", "Siemens S700 (Seattle)" and "Northgate Link Extension tunnel"

## Estimated, or different from the real thing

- No measured drawings are public. Room sizes were worked out from known ones: depth, car length, platform length, step height and the footprints on the map.
- Heights of the tunnel between the stations are one steady climb, not the surveyed profile.
- The platform level at each station fits the game's terrain.
- The artworks are the game's own pieces in the spirit of "Subterraneum" by Leo Saul Berk and "Fragment Brooklyn" by Lead Pencil Studio, not copies.
- Staff rooms, ventilation shafts and emergency stairs are closed doors.
