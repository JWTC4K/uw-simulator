# Map checklist

Section 11 of the update. Each named building, grouped by area, with how far its exterior has been checked. References are the USGS 2021 aerial (public domain, already in the game data) and public photos looked at for comparison only; no photo was copied into the game. Before and after pictures are in `docs/map/`.

## Done in this pass (2026-12-17)

| Area | What changed | Reference | Before / after |
|---|---|---|---|
| Hec Edmundson Pavilion, Pavilion Pool | New `sport` facade: one tall brick storey with big windows high up, instead of five storeys of office windows | Public photos of the 1927 pavilion | `east-before.jpg`, `east-after.jpg` |
| Dempsey Indoor, Nordstrom Tennis Center | Plain light metal halls with pale roofs, no window rows (they were drawn as 7 and 3 storey offices) | USGS aerial, public photos | same |
| Conibear Shellhouse, Baseball Grandstand | Glass shellhouse; concrete grandstand with a purple roof | Public photos | not pictured |
| University Village | 23 shop buildings: one or two tall storeys with shopfronts, white membrane roofs, varied wall colours (they were three and four storey blocks with grey roofs) | USGS aerial, `uvillage-aerial-usgs.png` | `uvillage-before.jpg`, `uvillage-after.jpg` |
| Husky Stadium, IMA | Looked at again from above; seating, roofs and field already match the lidar and photos, no change | USGS aerial | `east-after.jpg` |

Still wrong after this pass: the curved roofs of Dempsey Indoor and the tennis center are flat in the game (the building generator has no curved roof). University Village was rebuilt from the ground up on 2026-12-24, garages and landscaping included: see `docs/uvillage/RESEARCH.md`.

## Every area

### Central campus

- **checked against a photo** (57): Allen Library, Anderson Hall, Architecture Hall, Art Building, Bagley Hall, Baseball Grandstand, Benson Hall, Bill & Melinda Gates Center, Burke Museum of Natural History and Culture, Chemistry Building, Communications Building, Dempsey Hall, Denny Hall, Electrical and Computer Engineering Building, Founders Hall, Gerberding Hall, Gowen Hall, Guggenheim Hall, Guthrie Hall, Hans Rosling Center, Hitchcock Hall, Husky Health Center, Husky Union Building, Hutchinson Hall, Interdisciplinary Engineering Building, Johnson Hall, Kane Hall, Kincaid Hall, Life Sciences Building, Loew Hall, Mary Gates Hall, McMahon Hall, Meany Hall, Mechanical Engineering Building, Miller Hall, Molecular Engineering and Sciences, More Hall, Music Building, NanoES Building, Oak Hall, Odegaard Undergraduate Library, Paccar Hall, Padelford Hall, Parrington Hall, Paul G. Allen Center, Physics / Astronomy Building, Physics / Astronomy Tower, Physics/Astronomy Auditorium, Raitt Hall, Roberts Hall, Savery Hall, Sieg Building, Smith Hall, Suzzallo Library, Thomson Hall, University of Washington Club, William H. Gates Hall
- **automatic, not checked** (36): Aerodynamics Laboratory, Aerospace Engineering and Research Building (AERB), Atmospheric Sciences-Geophysics Building, Bank of America Executive Education Center, Chemistry Library Building, Clark Hall, Cunningham Hall, Cyclotron Building, Cyclotron Shop, E18 Solar Canopy, Engineering Annex, Engineering Library, Fluke Hall, Gatehouse 2, Gatehouse 3, Guggenheim Annex, Hub Bike House, Kirsten Wind Tunnel, Lewis Hall, Life Sciences Bike House, Light Reign, North Physics Laboratory, Oliver Hall, Paccar Bike House, Padelford Parking Garage, Plant Operations Annex 3, Plant Operations Annex 4, Plant Operations Annex 6, Plant Operations Building, Roberts Annex, Spratlen Hall, Theodore Jacobson Observatory, University of Washington Power Plant, Wilcox Hall, Wilson Ceramic Laboratory, wǝɫǝbʔaltxʷ – Intellectual House

### North campus

- **checked against a photo** (2): Hansee Hall, McCarty Hall
- **automatic, not checked** (3): Fleet Services, Hughes Penthouse Theater, University of Washington Plant Services Building

### South campus and medical

- **checked against a photo** (5): Health Sciences Education Building, Magnuson Health Sciences Center, Marine Sciences Building, Ocean Sciences Building, University of Washington Medical Center - Montlake
- **set from knowledge, no photo** (1): Brotman Baty Surgery Pavilion
- **automatic, not checked** (20): Bloedel Hall, Center on Human Development and Disability Clinic, Center on Human Development and Disability South, Central Utility Plant, Haring Center, Harris Hydraulics Laboratory, Lee H. Bennett Machine Works, Oceanography Building, Oceanography Dock Building, Oceanography Storage Shed, Oceanography Teaching Building, Portage Bay Building, Seattle Metro Pumping Station, South Campus Center, South Campus Garage, T-Wing Bike House, University of Washington, Wilson Annex, Winkenwerder Annex, Winkenwerder Hall

### Stadium, IMA and sports fields

- **checked against a photo** (8): Baseball Grandstand, Canoe House, Clarence S. "Hec" Edmundson Pavilion, Conibear Shellhouse, Dempsey Indoor, IMA Building, Nordstrom Tennis Center, Pavilion Pool
- **automatic, not checked** (5): Conibear Shellhouse Annex, Graves Annex, Graves Hall, Wayne Glittinger Team Building, Women's Fastpitch Softball Building

### U District and west

- **rebuilt 2026-12-24**: the whole district off campus, see `docs/udistrict/RESEARCH.md`. The lists below were made before that and only still hold for University buildings.

- **checked against a photo** (16): Alder Hall, Aquatic & Fishery Sciences, Cedar East, Cedar West, Commodore-Duchess Apartments, Condon Hall, Elm Hall, Gould Hall, Lander Hall, Maple Hall, Poplar Hall, Schmitz Hall, Social Work Speech and Hearing Sciences Building, Terry Hall, University of Washington Tower, William H. Foege Genome Sciences Building
- **set from knowledge, no photo** (1): George F. Russell Jr. Hall
- **automatic, not checked** (45): 4545 Building, A, Alumni House, B, Brooklyn Trail Building, C, Child Care Center, Clifton Aparments, Community Design Center, D, E, Eagleson Hall, Ethnic Cultural Center, Ethnic Cultural Theater, Fisheries Research and Teaching, Floyd and Delores Jones Playhouse, H, Henderson Hall, IC Annex, Industrious - Office Space, Instructional Center, J, John M. Wallace Hall, K, L, M, Marine Studies Building, N28, Northlake Building, Ocean Research Building #2, Portage Bay Parking Facility, Publications Services Building, Purchasing and Accounting Building, Southwest Maintenance Building, The Collegiana, Transportation Services, UW Medical Center - Roosevelt I, UW Medical Center - Roosevelt II, UW Tower Building S, UW Tower Garage A, UW Tower Garage B, University of Washington Center for Anxiety and Trauma Stress, University of Washington Drama Scene Shop, University of Washington Police Department, University of Washington West Campus Utility Plant

### University Village and east

- **automatic, not checked** (8): Bowman Building, Corp Yard Container 19, Corp Yard Container 28, Environmental Safety Office Building, Environmental Safety Storage Building, Gilman Building, Golf Driving Range Building, University of Washington Ceramic and Metal Arts Building
