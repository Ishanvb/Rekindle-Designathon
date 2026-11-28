# Map assets and provenance

`map-style.json` is the tracked dark vector/globe style. It derives from [OpenFreeMap Liberty](https://tiles.openfreemap.org/styles/liberty), with a continuously styled cartographic globe, subdued POIs, Allo Medium labels and real building footprints. Colourful world geography gradually desaturates into charcoal streets. No photographic map layer remains.

- Geographic vector data, tiles, glyphs and sprites: [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/), [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Required attribution stays in the map.
- Relief/elevation: [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), Terrarium encoded. GPU color-relief and hillshade provide stylized topographic detail. Full source credit is in [terrain-attribution.html](terrain-attribution.html).
- Typeface: [Allo 1.1.1 by Josh Puckett](https://allo.joshpuckett.me/), official Regular/Medium/Semibold WOFF2 downloads. SIL OFL 1.1 is included at `fonts/OFL.txt`. Latin map labels render the actual Medium file; other scripts use Noto fallback.
- Renderer, projection and atmospheric scattering shader: [MapLibre GL JS](https://maplibre.org/), pinned through package-lock.json. Dev/build copies the renderer, shared module, worker, CSS and BSD license into ignored `assets/vendor/` and the static distribution.
- `mark.svg` is the earlier AI-assisted project favicon. It is not displayed outside the phone.
- Interface icons: [MingCute Core Filled](https://github.com/mingcute-design/mingcute-icons), copied unchanged from the official `packages/svg/core-filled/` distribution at commit `9dc7d3ad074fb16477096a6a8109a6467d0e2fe3`. The small local SVG subset and Apache-2.0 license live in `icons/mingcute/`; no icon runtime or font is required. Local filenames add `-fill` to identify their style. The SVGs use a 24×24 view box and `currentColor`; use them as decorative CSS masks or inline SVG with `aria-hidden="true"`, with accessible names on their containing actions.

Stock demo photos and the illustrated Waterloo map have been removed. No user media is transmitted by this prototype.

## Demo-build content (planned)

- `memories/<place-id>/`: authentic team photos, videos, voice memos and journal text, converted per CLAUDE.md §6. Record the owner and consent status for each file here. Originals stay in gitignored `work/`.
- `renders/<place-id>/<variant>-{240,480,720}.webp`: **AI-generated** architectural miniatures (CLAUDE.md §7), made by `npm run render` with OpenAI image edits from reference photos. `renders/manifest.json` records each one's model, date and reference type (own photo, Street View screenshot or text only). Reference photos are uploaded to OpenAI, so they must not show people. `renders/placeholder.svg` (hand-made) is the fallback.

The globe, grey streets and simple 3D buildings share the same map projection/camera; the space backdrop is CSS. The map is not Apple MapKit and does not use Apple's proprietary assets. Styling and code were AI-assisted; provider imagery and geographic data are not AI-generated.
- `renders/{pho-tien-thanh,biidaasige-park,basecamp-bloor-west,glen-baillie}/day.svg`: hand-built vector stand-ins drawn by Claude from Google Street View observation (no Google imagery is embedded), with Allo glyph outlines for the signage. Marked `standIn` in the manifest.
