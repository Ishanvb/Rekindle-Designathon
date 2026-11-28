# Map assets and provenance

`map-style.json` is the tracked light vector/globe style. It derives from [OpenFreeMap Liberty](https://tiles.openfreemap.org/styles/liberty), with a continuously styled cartographic globe, subdued POIs, Allo Medium labels and real building footprints. Colourful world geography gradually desaturates into grey streets. No photographic map layer remains.

- Geographic vector data, tiles, glyphs and sprites: [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/), [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Required attribution stays in the map.
- Relief/elevation: [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), Terrarium encoded. GPU color-relief and hillshade provide stylized topographic detail. Full source credit is in [terrain-attribution.html](terrain-attribution.html).
- Typeface: [Allo 1.1.1 by Josh Puckett](https://allo.joshpuckett.me/), official Regular/Medium/Semibold WOFF2 downloads. SIL OFL 1.1 is included at `fonts/OFL.txt`. Latin map labels render the actual Medium file; other scripts use Noto fallback.
- Renderer, projection and atmospheric scattering shader: [MapLibre GL JS](https://maplibre.org/), pinned through package-lock.json. Dev/build copies the renderer, shared module, worker, CSS and BSD license into ignored `assets/vendor/` and the static distribution.
- `mark.svg` is the earlier AI-assisted project favicon. It is not displayed outside the phone.

Stock demo photos and the illustrated Waterloo map have been removed. No sample photo, note, audio, video or memory fixtures are mounted. No user media is transmitted by this prototype.

The globe, grey streets and simple 3D buildings share the same map projection/camera; the space backdrop is CSS. The map is not Apple MapKit and does not use Apple's proprietary assets. Styling and code were AI-assisted; provider imagery and geographic data are not AI-generated.
