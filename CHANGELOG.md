# Changelog

Notable changes to UW Simulator. Versions follow [Semantic Versioning](https://semver.org).

## [Unreleased]

### Buildings

- Rebuilt exteriors: 105 entries in `src/world/facades.ts`, each set by eye from photos of the real building, with modelled buttresses, gables, cornices, portals, oriels and balustrades.
- Houses and small apartment buildings have pitched roofs, porches and dormers of their own.
- Suzzallo Library can be entered: the porch and lobby, the study rooms with the espresso bar, the Grand Staircase, the Reading Room, and all five floors of the 1963 wing.
- McCarty Hall can be entered: seven floors of the residence hall with rooms, lounges, study and maker spaces, and hallways full of animals, football games and parties.
- Odegaard Undergraduate Library can be entered: three floors around the open stair, classrooms, lounges, stacks and quiet study, with about 2,000 students in it.
- University Village rebuilt from scratch: all 136 current tenants, the three garages, RH, Apple, QFC, the pavilions, internal streets, car parks with roof decks, planting, the frog fountain and evening lighting. Sources are in `docs/uvillage/RESEARCH.md`.
- University District rebuilt street by street from NE Pacific Street to Ravenna Boulevard: 480 buildings with exteriors of their own, 417 shop fronts and entrances with 304 real names, the station, the theatres, University Heights Center and Blessed Sacrament, the new towers, and the street furniture of the Ave. Sources, guesses and gaps are in `docs/udistrict/RESEARCH.md`.

### Loading screen

- New loading screen for starting up, playing alone and playing with others: inked characters in front of tilted pictures of campus, a sweep from one to the next, tips, and what is loading in the corner. The pictures are made by `tools/make_loading.py`.

### Menus

- New home screen with the same characters and places, and the new logo.
- Pause menu, settings, character, campuses, credits, map, conversations and notices share one look: black boxes, with whatever is selected in white. Map, Game, Online, Character and Settings are tabs you can switch between while playing.

### The Loop

- Light rail under campus: University of Washington and U District stations can be entered from the street and explored down to the platform, with moving stairs, elevators, ticket machines and departure boards.
- Trains run through the real curved twin tunnel on a timetable of their own, in both directions and on past the edges of the map. Walk aboard, move about, sit down and get off, without a loading screen.
- Passengers come in from the street, wait, board, ride and leave. Some are regulars.
- What is measured and what is estimated is in `docs/THE_LOOP.md`.

### Missions

- A Seat in Odegaard, for one player or a team: Tamsin pays you to find her somewhere to study.
- Peaks and Professors, for one player or a team: hike the real Mount Pilchuck trail to its fire lookout with a student and a professor who cannot stand each other, and hold on when the professor slips off the slab.

### Graphics

- New sky, clouds, sun shafts, wall and ground materials, and trees.
- Mount Pilchuck: old-growth forest, moss, fog and light shafts below; heather, talus and pale granite above a sea of cloud; Rainier, Baker and Glacier Peak on the horizon from real elevation data.
- Baked light inside the library, for daylight and lamps separately.
- Mount Pilchuck: old-growth forest, moss, fog and light shafts below; heather, talus and pale granite above a sea of cloud; Rainier, Baker and Glacier Peak on the horizon from real elevation data.
- Walls no longer go through a hidden geometry shader on Windows, which cost about 15 ms a frame on integrated graphics.

### Fixed

- Sprinting into a wall inside a building no longer drops the player through the floor.

## [1.0.0] - 2026-12-18

The first open source release.

### The campus

- Central and north campus, the U District, University Village and Husky Stadium, built from open map data and lidar.
- Day and night, weather, crowds, traffic, two city buses and geese.

### Multiplayer

- Public and private campuses for up to 24 people, invite links, a waiting line and movement checks on the server.
- Solo play with the same rules, no server needed.

### Things to do

- Skateboards, scooters, bikes, cars, wall runs and ragdolls.
- Nine jobs, two co-op kitchens, a barbershop and pizza runs.
- The Lemon Loop, four street races and time trials.
- Football at Husky Stadium for up to 11 people.
- Chess and mog battles, against the locals or other players.
- The Tumbling, Rainier Erupts, Gubby's 20 Cups, three errands and four neighbors.
- Money, 20 levels, a shop, pets, campus security and surprise events.

### Not open yet

- UW Royale is greyed out on the title screen.
- Proximity voice is off by default.

[1.0.0]: https://github.com/TheAgencyMGE/uw-simulator/releases/tag/v1.0.0
