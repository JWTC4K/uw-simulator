# McCarty Hall: architectural reference

The building modelled here is the present McCarty Hall (KieranTimberlake, opened 2018, LEED Gold), not the hall of 1963 that stood on the same ground.

## Sources

| What | Where it came from | Used for |
|---|---|---|
| Floor plans, floors 2 to 8, 7 pages | HFS, `McCarty-Floor-Plans.pdf`. The page is gone from hfs.uw.edu; the Internet Archive copy of 2023-09-10 is complete | Every wall, door, room number, floor area and piece of drawn furniture above the MILL |
| MILL level plan | HFS, `updated_mccarty_2026.pdf`, linked from the page about renting The MILL | The makerspace, labs, meeting room, washrooms. The page crops the west half, but the drawing underneath still holds it, elevators included |
| HFS room drawings and photographs | hfs.uw.edu, McCarty Hall | Furniture of doubles, triples and suites, bathroom fittings, lobby, floor lounge, laundry |
| Exterior and interior photographs | HFS, KieranTimberlake (Bruce Damonte and others), The MILL's pages | Cladding, lanterns, bleacher stair, ceilings, colours |
| Outline, roof and ground heights | The game's own survey: map outline and lidar | Position, scale, turn, floor levels |

Photographs were looked at, never copied into the game. Logos and brand names are left out.

## Fitting the plans to the ground

The drawings are vectors. Ten corners of the drawn walls were matched to the surveyed outline by least squares: 1 plan point = 0.0995 m, turned 1.61 degrees, and no corner off by more than 0.3 m. Floors 2, 3 and 8 are drawn a little shifted on their pages and were moved back by their elevators and stairs. The MILL sheet has another scale, 0.0450 m a point.

All coordinates in `src/world/mccarty/plan.ts` are points of the floor 5 drawing.

## Levels

Floor to floor is 3.0 m above floor 2 and 5.0 m under it. This was found from the lidar roof (75.1 m on the north and west wings, 72.3 m on the east) and agrees with the ground at every entrance.

| Level | Height above the sea | What meets the ground there |
|---|---|---|
| MILL (B) | 49.15 | North path along Kincaid Ravine, south-east service court |
| 2 | 54.15 | South court: elevator lobby doors, MILL entry stair |
| 3 | 57.15 | Main entrance, at the top of the south steps |
| 4 | 60.15 | Bank west of the building (61 m), outside the lounge |
| 5, 6, 7, 8 | 63.15, 66.15, 69.15, 72.15 | |
| Roof | 72.15 east, 75.15 north and west | |

## Massing

Three arms round an elevator core.

* **North wing**, floors 2 to 8, 17.2 by 47 m. Floor 2 stops 3.2 m short, so the floors above overhang at the north end.
* **West wing**, floors 2 to 8. Floors 5 to 8 stand out 2.5 m over the glazed south front of floors 2 to 4 and make the covered walk before the entrances.
* **East wing**, floors 2 to 7, 56 by 17 m, over the MILL.
* **Lanterns**: the glazed lounges at the ends of the east wing (floors 2 to 7) and west wing (floors 5 to 8). They are narrower than the wings and stand free of the ground on concrete columns.
* **Pavilion**: collaboration space and MILL entry, one storey, glass, south of the core.

No source shows a bridge to another building, so none is built.

## Outside

* Dark standing-seam metal, one storey to a sheet, with a metal line at every floor.
* On the long sides, panels of western red cedar slats alternate with the metal like a woven basket and change places from floor to floor. Every bedroom has one tall window with a pale frame and a leaf that opens.
* Lanterns: floor-high panes in twos and threes between vertical metal fins.
* Foot: dark brick, large glazing at the MILL, floor 2 and floor 3 public rooms, smooth pale soffits.
* Flat white roof, dark parapet, metal plant boxes.
* Ground: concrete steps with steel handrails, banks of boulders, dense shrubs, tall conifers, asphalt and concrete paths, dark pole lamps, hoop racks. The site falls 12 m from west to east.

## Floors

Rooms are numbered from the core: x02 to x22 north, x31 to x50 west, x61 to x87 east.

* **MILL level**: maker space B45 with three bays of glass to the north, two groups of round tables, six tables for four, tables round the columns, a high counter at the lab glass, benches, laser cutters, printers and a double sink along the south wall. Lab manager B47, BSL-1 lab B49, equipment B53, BSL-2 lab B54, meeting room B52 with four rows of tables, storage B46, washrooms B40 and B42, custodial B45D, service corridor to the elevators, stair ST4.
* **Floor 2**: lounge 238 with kitchen 236, laundry 240, bike storage 239, washroom 237, music rooms 231 and 233, collaboration space 270C, MILL entry 270B; bedrooms 204 to 221 and 261 to 286, six of them studios; lounge 287.
* **Floor 3**: main entrance, main lounge 335A (two storeys high), kitchen 335B, meeting rooms 331 and 337, residential life office 330, washrooms 336 and 338; bedrooms 302 to 322 and 361 to 386; lounge 387.
* **Floor 4**: lounge 449 over the entrance, looking into the main lounge; bedrooms 402 to 421, 431 to 445, 461 to 486; lounge 487.
* **Floors 5 to 7**: bedrooms in all three wings, study rooms x03 and x22, lounges x49 and x87.
* **Floor 8**: north and west wings only. A door leads to the east roof and its plant rooms.

Stairs: ST1 (floors 2 to 8, core), ST2 (2 to 8, north), ST3 (3 to 8, west), ST4 (MILL to 7, east). Two elevators serve all levels.

## Bedrooms

| Type | Area | On the plan | Contents |
|---|---|---|---|
| Double | 213 to 220 sq ft | two residents | two beds, two desks with chairs and drawers, two wardrobes, private bath |
| Double with triple set-up | same room | two residents | as the double, plus the third desk, chair and drawers |
| Triple | same room | three residents | three beds, one of them lofted, three desks, chairs, drawers and wardrobes, private bath |
| Three-person suite | 305 sq ft (x20) | three residents | three of everything; toilet, shower and basin apart |
| Four-person suite | 320 to 410 sq ft | four residents | four of everything; toilet, shower and basin apart |
| Studio | 220 sq ft | one resident | bed, desk, wardrobe, kitchenette, bath |
| Single | 175 to 213 sq ft | one resident | bed, desk, wardrobe, bath |

Bath of a standard room: shower next to the corridor wall, then the basin, then the toilet; door beside the toilet. Rooms are mirrored in pairs with the baths back to back.

## What the sources do not settle

* Ceiling heights are not printed. 2.62 m follows from the storey height and photographs.
* The MILL plan shows the entry stair broken off. It is built as the photographs show it: wide timber steps to sit on, with a stair alongside.
* Doubles that carry a third set of furniture are not marked on the plans; HFS only gives their number.
* Inside plant, IDF and custodial rooms nothing is published. They stay shut.

## Hallway chaos

`src/world/mccarty/mayhem.ts` fills whichever floor the player is on. One cast is moved from floor to floor, so the cost does not grow with the building.

* **Ways.** A grid of the free floor (0.4 m) is found from the walls and furniture when a floor is first entered, a few cells a frame. Everyone walks shortest ways over it and steps round the player. Nobody but the DJ desk has collision, so nobody can trap the player.
* **Animals.** A corgi hunts a ginger cat, a tuxedo cat rides a robot vacuum, a raccoon carries a slice of pizza, a goose chases the pizza runner, a husky follows the player, a goat wanders. All can be petted.
* **Birds.** Three pigeons, two parrots and a gull fly the corridors, land, and take off when the player comes close.
* **Football.** Floors 2 to 8, north corridor: passer, receiver, defender and four onlookers, with catches, drops and touchdowns. "Call for the ball" and "Throw it back" bring the player in.
* **Desk chair race.** Floors 2 to 7, east corridor.
* **Conga line.** Seven people, all floors.
* **Parties.** Every lounge from floor 2 to 8: thirteen dancers, DJ desk, mirror ball, balloons, confetti, light strips. The room shader dims the lamps and adds the moving spots (`pA`, `pB`, `pC`, `pT` in `suzzallo/shade.ts`). Music comes from `snd.edm` and gets louder and clearer towards the lounge.

The MILL level has animals, birds and the conga line only.
