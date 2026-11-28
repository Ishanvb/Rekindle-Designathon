# Map assets and provenance

`map-style.json` is the active natural day/cartoon-city vector style; `map-style-night.json` retains the dark variant. It derives from [OpenFreeMap Liberty](https://tiles.openfreemap.org/styles/liberty), with a continuously styled cartographic globe, subdued POIs, Allo Medium labels and real building footprints. The active style uses green/blue world geography and a restrained street city; the retained dark variant fades into charcoal streets. No photographic map layer remains.

- Geographic vector data, tiles, glyphs and sprites: [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/), [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Required attribution stays in the map.
- Relief/elevation: [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), Terrarium encoded. GPU color-relief and hillshade provide stylized topographic detail. Full source credit is in [terrain-attribution.html](terrain-attribution.html).
- Typeface: [Allo 1.1.1 by Josh Puckett](https://allo.joshpuckett.me/), official Regular/Medium/Semibold WOFF2 downloads. SIL OFL 1.1 is included at `fonts/OFL.txt`. Latin map labels render the actual Medium file; other scripts use Noto fallback.
- Renderer, projection and atmospheric scattering shader: [MapLibre GL JS](https://maplibre.org/), pinned through package-lock.json. Dev/build copies the renderer, shared module, worker, CSS and BSD license into ignored `assets/vendor/` and the static distribution.
- `mark.svg` is the earlier AI-assisted project favicon. It is not displayed outside the phone.
- Interface icons: [MingCute Core Filled](https://github.com/mingcute-design/mingcute-icons), copied unchanged from the official `packages/svg/core-filled/` distribution at commit `9dc7d3ad074fb16477096a6a8109a6467d0e2fe3`. The small local SVG subset and Apache-2.0 license live in `icons/mingcute/`; no icon runtime or font is required. Local filenames add `-fill` to identify their style. The SVGs use a 24×24 view box and `currentColor`; use them as decorative CSS masks or inline SVG with `aria-hidden="true"`, with accessible names on their containing actions.
- `icons/search-line.svg`: a team-drawn outline magnifier (2px round stroke, 24×24 grid) for the location search field, where the filled MingCute glyph read as a solid disc. Original work, not MingCute.

The initial screen-study fixtures and illustrated Waterloo map are removed. No user media is transmitted by this prototype.

The add chooser uses original preview artwork in `media/`: a cartoon coastal scene, cropped paper text and a static waveform. These decorate the four media-type choices; the sample scene also backs the chooser’s video play tile. Shared white frames, slight tilts and shadows in `src/media-tiles.css` also wrap selected or created content on the map.

The user-authorized creation library in `demo/` contains 32 Unsplash photographs and three Mixkit video clips with matching posters, totaling approximately 8.7 MB. [Demo provenance and licenses](demo/README.md) record each creator, source and local rendition. These assets are local examples, not the user’s personal library. `src/demo-library.js` assigns approximate demo coordinates and illustrative experience dates, both labelled as demo metadata; no EXIF is extracted. The authentic team library in `memories/` appears first in the picker. All 14 authentic media items are seeded at team-assigned coordinates; new confirmed additions are session-only, and supplemental stock is never seeded. Notes and recordings are created locally; no user media is transmitted. The original illustrated Waterloo map and old initial-screen fixtures remain removed.

## Team media and legacy renders

- `memories/<place-id>/`: authentic team photos, videos, voice memos and journal text, converted per CLAUDE.md §6. Record the owner and consent status for each file here. Originals stay in gitignored `work/`.
- `renders/<place-id>/<variant>-{240,480,720}.webp`: **legacy, unused AI-generated** architectural miniatures (CLAUDE.md §7), made by `npm run render` with OpenAI image edits from reference photos. `renders/manifest.json` records each one's model, date and reference type (own photo, Street View screenshot or text only). Reference photos are uploaded to OpenAI, so they must not show people. `renders/placeholder.svg` (hand-made) is the fallback.

Building icons/city-building stacks and decorative trees are removed from the active map. Retained render files and pipeline notes are provenance, not active UI. Geographic memory tiles remain visible at all zooms.

The globe, grey streets and simple 3D buildings share the same map projection/camera; the space backdrop is CSS. The map is not Apple MapKit and does not use Apple's proprietary assets. Styling and code were AI-assisted; provider imagery and geographic data are not AI-generated.
- `renders/{pho-tien-thanh,biidaasige-park,basecamp-bloor-west,glen-baillie}/day.svg`: legacy, unused hand-built vector stand-ins drawn by Claude from Google Street View observation (no Google imagery is embedded), with Allo glyph outlines for the signage. Marked `standIn` in the manifest.

### `memories/` provenance (added 2026-11-28)

Authentic team photos and videos from the user's "Rekindle Prop Photos" upload, not AI-generated. They were converted per CLAUDE.md §6 (photos ≤ 1600 px, ≤ 400 KB, metadata including any GPS stripped; videos H.264/AAC ≤ 1080p with `+faststart` and a poster frame). Originals are kept locally in gitignored `work/originals/`.

| File | Original | Notes |
|---|---|---|
| `pho-tien-thanh/pho.jpg` | `pho.HEIC` | Shows friends' faces: consent needed before the public demo |
| `biidaasige-park/park.jpg` | `Park.JPG` | |
| `basecamp-bloor-west/climb.mp4`, `climb-poster.jpg` | `Climb.MOV` | |
| `glen-baillie/alley.jpg` | `8 Glen Baillie.JPG` | |
| `stc-waterloo/team.jpg` | `STC.JPG` | Team photo with faces: consent needed |
| `kinton-ramen-waterloo/ramen.jpg` | `Ramen.jpg` | |
| `sagrada-familia/sagrada.jpg` | `Sagrada.JPG` | |
| `nevermind-pub/pub.jpg` | `Pub.HEIC` | |
| `encants-flea-market/flea.jpg` | `Flea.JPG` | |
| `quadriga-aurora/horse.mp4`, `horse-poster.jpg` | `Horse.MOV` (4K) | |
| `dlf-emporio/dinner.jpg` | `Dehli Mall.JPG` | |
| `palm-green/wedding.jpg` | `Palm .JPG` | Wedding guests' faces: consent needed |
| `gola-sizzlers/street.jpg` | `sizzler.JPG` | |
| `77-mutual-street/dinner.jpg` | `77 Mutual Street.JPG` | Not yet a place in `src/places.js` or CLAUDE.md §5 |

`Rekindle Designathon JAM.jpg` (an isometric-city design reference, likely third-party artwork) stays in `work/originals/` and is not published.

### AI-generated renders (`renders/<place-id>.webp`)

Each place's miniature is **AI-generated ahead of time** by `npm run render` (`scripts/render.mjs`) and committed; the site only loads these static files and never calls an AI API. Generation uses OpenAI's image edit endpoint (`gpt-image-2.5-sunburst`, transparent WebP, compression 80) with one shared, versioned prompt template (isometric 3/4 view, matte hand-built miniature in soft pastel colours with smooth Blender-like shading, small square base, soft studio light). Inputs: the place's reference photo `work/sources/<id>.jpg` (gitignored, never committed; exterior shots only, no people, because the photo is uploaded to OpenAI), plus the approved hero render as a style reference once it exists. Well-known landmarks may be generated from their text details alone.

`renders/manifest.json` → `<id>.render` is the provenance record for each file: source image, style reference, prompt template version, model, size, bytes, timestamp and whether it is the approved style reference. Missing or failed renders fall back to `renders/placeholder.svg`.

### `memories/trip/` (added 2026-11-28)

75 authentic team photos and videos from the user's `Memories/` upload (originals gitignored), converted per CLAUDE.md §6 by `scripts/import-trip-media.py` (photos ≤ 1600 px, metadata incl. GPS stripped; videos H.264 ≤ 1080p with posters; one 2-minute clip at 480p to stay under 8 MB). Capture times/positions live in `src/trip-media.js`. Not AI-generated. Some show friends' faces: consent needed before the public demo.
