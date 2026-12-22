# UNIQNOTE World Tour

A self-contained Korean travel game. Explore a travel region, open its cities/counties/districts, choose a real attraction or village, then perform on a red stage keyboard to collect a dated logo stamp and a local souvenir.

## Version 4.2.0 — restaurant diary and portable sources

See [START_HERE.md](START_HERE.md) for the Korean quick start. The #food route opens the restaurant diary. Paste a shared Naver Map or Google Maps place, type a name or choose saved places from a UTF-8 CSV, TSV or GeoJSON file. The selection stays in this browser. Visits, their dates and stamps are explicit. Name-only saves have no marker until the user supplies a location. This build uses no map account credentials. Online street tiles are from OpenStreetMap.

Run node build.mjs to build from template.html, art, data, styles and scripts. Run node verify-food.mjs and node verify_national_runtime.js to check compatibility and geography.

## Version 4.1.1 — Navy stamps

The ticket uses the owner-supplied Republic of Korea Navy lockup. The stage, flag, map, passport and reward use the compact symbol. Both WebP files in art/ are embedded unchanged by build.mjs. The chapter name 해군홍보단 describes a visit period. A saved custom logo overrides both artwork variants until the owner restores the default. Existing visit identifiers and dates are unchanged.

## Version 4.1 — photo field guide

Open the camera menu, a local region guide or any built-in attraction, village or island. The #guide URL opens the catalogue. A #guide/PLACE-ID link opens a specific public place. Both work from the self-contained build. The older passport IDs, record storage key and JSON format stay the same.

- data/guide-facts.json contains 7,974 attributed facts for 3,105 attractions, museums and villages. The original place URLs, reference dates and supplemental source links appear on the detail view. Hours and services are a snapshot. 417 records have factual fields without an introduction.
- gallery/credits.json contains per-photo attribution and licence URLs for Wikimedia Commons. 190 place entries include resized WebP copies under the indicated licences. Three others use remote URLs. The optional second source, data/kto-images.json, contains 1,199 KOGL TourAPI references (https://www.data.go.kr/data/15101578/openapi.do). Only original remote images are displayed, with source credit and the full frame. The legacy TourAPI source metadata used for name/coordinate matching is available at https://github.com/enjoytripProject/enjoytrip/blob/main/enjoytrip/src/main/resources/attraction_info_data.sql. The combined set covers 1,274 distinct place IDs. data/fishing-photos.json is for external reference links only.
- Location plates use a simplified OpenStreetMap extract from Geofabrik, © OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright. Download the derivative local-atlas.json.gz using the map credit link in the guide. The gzipped JSON includes coast polygons, forest and water polygons, rivers, tertiary, secondary/primary and major roads, then place labels. Line and polygon points are delta-coded longitude/latitude pairs in units of 1/5000 degree from 123° E and 31° N. Labels use lon, lat, name and priority. data/local-atlas.py documents the offline preparation. The plates are for orientation only.

## Version 4.0 — illustrated world tour

The opening scene has 17 familiar travel zones plus direct selections for Ulleungdo and Seonyudo. Art coordinates are stage locations. The detailed atlas uses the geographic coordinates. Keep art and map markers separate. Hover, keyboard focus and an optional label toggle reveal names. Select a zone to travel there or use the secondary button to navigate local places.

Choose a stamp to trigger a four-second automatic piano performance, flag and souvenir. No composition, input exercise, or scoring is required. Dates and memories are optional. The supplied UNIQNOTE logo is preserved. Each visit keeps its stamp type. Visit records are written at completion only. Existing backups remain compatible.

Original illustrations and creation notes live in art/ and art-direction.md. The map contains 19 travel choices, the atlas and search expose all records. Build with node build.mjs from the project root.

## Version 3.0 — nationwide exploration

- 6,789 registered places: 3,389 islands, 17 travel zones, 269 administrative exploration entries, 3,105 attractions/villages, and 9 preserved legacy locality IDs.
- The official administrative list contains 227 autonomous municipalities, 39 nonautonomous city districts, two Jeju administrative cities, and one Sejong single-tier entry. It is based on the MOIS legal-dong release dated 2026-11-25.
- All 269 administrative nodes have at least one attraction/village in their descendant tree. This does not claim to include every attraction or village in Korea.
- 142 sourced specialty cards and 134 explicitly fictional performance souvenir cards. All 14 Jeonbuk and all 22 Gyeongbuk cities/counties have sourced local specialties. Remaining municipalities without a verified specialty get a named local performance postcard.
- Monochrome rectangular controls and collectible cards with front/back views, provenance, collection count, first acquisition date, and recorded travel dates. Terrain, performer art, and the red keyboard retain their colors.
- 6,765 places have representative coordinates; 24 island coordinates remain unverified and can be recorded from the list.

## Version 3.1 — quiet map names and visit-specific stamps

- Arbitrary village/forest/castle region decorations are removed. Borderless names appear on region or district hover and keyboard focus. A map control can expose names for touch use, with the existing hierarchical list available as well.
- Every visit records `stampType` (`uniqnote` or `navy`). Prior visits without the field remain UNIQNOTE; existing visit editing keeps reward, ID, and creation timestamp.
- The map, passport cards, individual memories, performance flag, and performance stamp use the selected visit's stamp. When both eras exist at one place, the card lists both and the detail view shows each dated stamp. The map uses the latest travel date.
- A Navy publicity-band logo can be registered under record management or within a Navy visit form.
- PNG/JPEG/WebP uploads are decoded and saved as bounded PNG data in `stampAssets.navy`. JSON and HTML backups include the asset; CSV includes stamp type. Importing a backup with a registered Navy asset also updates that shared asset.
- Replaying a newly entered historical visit uses that exact completed visit, even when another visit has a later travel date.

## Record compatibility

The original 3,546 place IDs and all 25 original loot IDs are retained. Existing local records and JSON backups remain compatible. City IDs were reused while official administrative codes and parent relationships were added. Legacy whole-metropolis visits remain at travel-region level; Jeju island remains above its two administrative cities. New additions do not invent past visit dates or rewards.

Visits are stored in this browser only. JSON, HTML, and CSV exports remain available. Canceling before performance completion adds no visit or reward. Replaying uses the reward saved with that visit and does not add another one. A new visit cycles through the locality's sourced rewards when there are several.

## Sources and scope

- Administrative names/codes: Ministry of the Interior and Safety, https://www.code.go.kr/stdcode/regCodeL.do . The November release has 16 current top-level administrative names. The game retains 17 familiar travel zones, splitting the former Gwangju and Jeonnam areas for exploration. Travel zones are not current administrative units.
- Administrative geometry: OpenStreetMap contributors / Geofabrik, ODbL, 2026-12-11. Simplified game boundaries, not official legal boundary determinations. Representative points were checked inside matched boundaries; GeoNames coordinates are CC BY 4.0.
- Islands: Korea Island Development Institute and Ministry of Oceans and Fisheries public lists; 484 inhabited, 2,904 uninhabited, plus Jeju main island. Existing source fields are retained.
- POIs: data.go.kr standard datasets 15021141 (tourist sites), 15013113 (rural/fishing experience villages), 15017323 (museums/art galleries), plus 13 individually sourced highlights. 3,221 source rows, minus 3 coordinate-error rows and 126 duplicate rows, plus 13 highlights = 3,105 places. Metadata contains licenses and exclusions.
- Specialties: NAQS geographical indication registration snapshot 2026-03-17; official Jeonbuk Agricultural Research and Extension Services and Gyeongsangbuk-do specialty tables; municipal tourism and cultural sources per card. Province-wide or island-only products retain their appropriate scope. Product names/origin mappings are factual; card copy and category pictograms are game presentation.
- Travel-zone background: Statistics Korea 2018 geometry via southkorea-maps, retained as familiar game regions. Natural Earth public domain. Leaflet BSD-2-Clause; license is included.
- Original character art derives from the supplied photo. The Web Audio phrase is an original piano-style cue, not a recording of the reference person or of a Nord keyboard.

## Build and deployment

`dist/index.html` is the complete offline-capable game, including scripts, vector geography, logo, character artwork, and sounds. `node build.mjs` updates that file from readable runtime/style files and JSON data. External street-map tiles and source links require an internet connection. Default access remains owner-private on the existing Site.

Detailed source metadata and validation snapshots live alongside the readable source. Do not replace the original localStorage key or remove legacy IDs without an explicit data migration.
