# Changelog

Notable changes to UW Simulator. Versions follow [Semantic Versioning](https://semver.org).

## [Unreleased]

### Buildings

- Rebuilt exteriors: 105 entries in `src/world/facades.ts`, each set by eye from photos of the real building, with modelled buttresses, gables, cornices, portals, oriels and balustrades.
- Houses and small apartment buildings have pitched roofs, porches and dormers of their own.
- Suzzallo Library can be entered: the porch and lobby, the study rooms with the espresso bar, the Grand Staircase, the Reading Room, and all five floors of the 1963 wing.

### Missions

- Peaks and Professors, for one player or a team: hike the real Mount Pilchuck trail to its fire lookout with a student and a professor who cannot stand each other, and hold on when the professor slips off the slab.

### Graphics

- New sky, clouds, sun shafts, wall and ground materials, and trees.
- Mount Pilchuck: old-growth forest, moss, fog and light shafts below; heather, talus and pale granite above a sea of cloud; Rainier, Baker and Glacier Peak on the horizon from real elevation data.
- Baked light inside the library, for daylight and lamps separately.
- Walls no longer go through a hidden geometry shader on Windows, which cost about 15 ms a frame on integrated graphics.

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
