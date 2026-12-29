# University Village: research and reconstruction

State of the tenants: 24 December 2026. Shops change often; the list below is what the village's own directory showed on that date.

## How the place was measured

| What | Source |
|---|---|
| Building outlines, roads, paths, parking | OpenStreetMap (ODbL), already in the map data |
| Ground and roof heights | City of Seattle and USGS lidar, already in the map data |
| Walks, beds, stalls, trees, car park rows | USGS aerial (public domain), `docs/map/uvillage-aerial-usgs.png` |
| Which shop is where | Village directory and map, mall directory with addresses, news about openings and moves |
| Facades, materials, garages, landscape | Architects' project pages and public photos, looked at for comparison only. No photo or logo file is in the game |

Units are metres. x is easting minus 552140, z is 5278520 minus northing.

## Sources

- Directory: https://uvillage.com/directory/ , https://www.simon.com/mall/university-village/stores , https://www.simon.com/mall/university-village/map/
- Garages and pavilions: https://sww-ai.squarespace.com/university-village-west-garage , https://sww-ai.squarespace.com/shake-shack-university-village , https://sww-ai.squarespace.com/storefronts , https://www.mka.com/projects/university-village/
- Landscape: https://hewittseattle.com/project/universityvillage/
- City design review papers: https://www.seattle.gov/dpd/AppDocs/GroupMeetings/DRReport3008972AgendaID2481.pdf , https://web.seattle.gov/SDCI/ShapingSeattle/File/Get/10230404
- RH Gallery: http://images.restorationhardware.com/media/press/2019/Seattle_Release.pdf
- Openings and history: https://www.seattlemet.com/style-and-shopping/what-stores-are-at-u-village-and-when-did-they-open , https://mynorthwest.com/lifestyle/huckberry-seattle-store-open/4309981 , https://mynorthwest.com/lifestyle/brooks-running-seattle-store/4307150 , https://whatnow.com/seattle/retail/simply-seattle-planning-permanent-u-village-store/ , https://rothys.com/pages/stores-seattle , https://www.buckmason.com/pages/buck-mason-university-village.md

## Tenants

All 136 entries of the directory have a front or a sign in the game (Starbucks counts twice).

Aesop, Anthropologie, Apple, Aritzia, Athleta, Aveda Store, Away, Ba Bar, Backcountry, Bamboo Sushi, Banana Republic, Bank of America, Ben Bridge Jeweler, Bloomie's, bluemercury, Bonobos, Brandy Melville, Bright Horizons Child Care, Brilliant Earth, Brooks Running, Buck Mason, Catbird, CB2, Chipotle, Clare V., Cotopaxi, Crate & Barrel, Credo Beauty, Delfino's Chicago Style Pizza, DeLille En Ville, Din Tai Fung, Eileen Fisher, Elemental Wood Fired Pizza, Ernesta Home, Eureka!, Evereve, Evergreens, Everlane, Faherty, Fireclay Tile, Fireworks, Fran's Chocolates, Frankie & Jo's, Free People, FrogLegs, Gap, Gene Juarez Salons & Spas, Glassybaby, Happy Lemon, Headlines Salon, Hello Robin, Hey Bagel, Hokkaido Ramen Santouka, Huckberry, IDINA Bride, InSpa, Interior Define, J.Crew, Jenni Kayne, Joe & The Juice, JOEY Uptown, Kiehl's, Kumon, LaserAway, Le Labo, Levi's, Lucid, lululemon, Madewell, Management Office, Margaret O'Leary, Marine Layer, Market Optical, Mejuri, Mendocino Farms, Metropolitan Pilates, Mochinut, Molly Moon's, Mr. West Cafe Bar, Mud Bay, Nespresso, Next Level Veggie Grill, On, Paint the Town, Paper Source, Parachute, Pasta & Co., Piatti, Pottery Barn, Pottery Barn Kids, Prenuvo, Purple, QFC, Rachel's Ginger Beer, rag & bone, Ravenna Gardens, Razer, Reformation, RH Gallery, Rivian, Room & Board, Rothy's, Seattle Sun Tan, Sephora, Sézane, Shake Shack, Ship Ship, Simply Seattle, Skin Spirit, Sole Food, Something Silver, Starbucks, Starbucks North, Styled Seattle, Sunglass Hut, Tesla, The Art Study, The Confectionery, The French Guys Bakery, The North Face, The Shade Store, Timeworks, Trophy Cupcakes, TruFusion, Twist, Velvet by Graham & Spencer, Veronica Beard, Victoria's Secret, Village Maternity, Village Shoe Repair, Virginia Mason Franciscan Health, Visual Comfort & Co., Vuori, Warby Parker, Washington Hall, Williams-Sonoma.

Closed or gone, so left out on purpose: UPS Store, AT&T, Verizon, Sundance, Juice Press, SoulCycle, Jamba, Pink, Ma'ono, T-Mobile, Amazon Books, Eddie Bauer.

### Placed by judgement

The exact unit could not be confirmed for these. They stand in the most likely gap: Ernesta Home, Fireclay Tile, Le Labo, Washington Hall, Victoria's Secret, Styled Seattle, Management Office, Glassybaby. Huckberry is not open yet; its panel says spring 2027. Fronts without a clear photo follow the brand's usual shopfront, not the exact Seattle one.

## Real names

The rest of the game uses parody names for shops (`tools/brands.py`). University Village shows the real ones, as asked for by the project owner. The lettering is set in open fonts (`tools/fonts/`); no logo file is used. See `NOTICE.md`.

## Where things are in the code

| File | Holds |
|---|---|
| `src/world/uv/plan.ts` | One entry per shop front, and which building and side it stands on |
| `src/world/uv/shop.ts` | Builds a front: openings, glass, doors, signs, canopies. `step` on a side gives each shop its own floor on a sloping street |
| `src/world/uv/kit.ts` | Parts: walls, windows, doors, awnings, cornices, lamps, rails, lettering |
| `src/world/uv/blocks.ts` | Garages, RH, Apple, QFC, pavilions, covered walks, fountain, waterfall |
| `src/world/uv/site.ts` | Paving, car park, kerbs, beds, trees, furniture |
| `src/world/uv/props.ts` | Benches, lamps, tables, umbrellas, plants, frogs |
| `src/world/uv/ids.ts` | Map buildings that this work replaces, and the roof decks |
| `tools/make_letters.py` | Run after changing any sign text: it only keeps the letters in use |
| `tools/dev/uvillage.js`, `tools/dev/uvwalk.js` | Test pictures; the walk that checks doors and walls |

## Checks

`uvwalk.js` samples the ground every half metre with a body-sized capsule. It lists shop doors nobody can reach, walls a person can pass through, and floors that do not meet the pavement. Result on 24 December 2026: no open walls, and every door reachable except a service door behind QFC, which stands on a loading dock.

One doorstep is high: Seattle Sun Tan, 0.43 m at its door, because its pavement slopes.

Speed in the production build, 1920 x 1080, medium quality, automatic resolution on (it settled at 65 to 75 %), Ryzen 7 7730U with integrated graphics, inside the desktop app's browser pane: 36 to 41 frames a second in four village spots, day and night. In the same run the Quad gave 34 and the Ave 20.

Shops cannot be entered. Behind the glass is a drawn room, not modelled furniture.
