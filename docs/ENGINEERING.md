# Engineering context

## Current architecture

The initial repository was empty. The first dependency-free illustrated screen study has been superseded by the user's explicit request for a real worldwide map and a phone-only presentation. The runtime remains native HTML/CSS/JavaScript modules, now with **MapLibre GL JS 6.20.0** as the pinned geographic renderer. No frontend framework or backend has been selected.

MapLibre was selected for real coordinate projection, continuous globe rendering, interruptible camera movement, custom styling and support for future geographic media layers. Mapbox was considered; the current MapLibre/OpenFreeMap/Mapzen combination works without an access token or account while providing both street-level geometry and a styled cartographic globe. Apple MapKit is not integrated; the vector style is Apple-inspired, not an exact reproduction of proprietary Apple data or rendering.

## Setup and commands

Node 20+:

```sh
npm ci
npm run dev
npm run check
npm test
npm run build
```

The development server prints its localhost URL. Leave it running for user testing unless asked to stop; the user explicitly requested a persistent localhost preview. `PORT=4174 npm run dev` uses another port; `HOST=0.0.0.0` deliberately enables LAN testing. Before dev/build, `scripts/vendor.mjs` copies the pinned renderer, shared module, worker, CSS and license from node_modules into ignored `assets/vendor/`. The static output in `dist/` includes these assets. A fresh checkout needs `npm ci`; there are no credentials or environment secrets.

The worker is explicitly served from the same origin, with correct `.mjs` MIME types. `npm run build` packages static files; opening modules directly under `file://` is unsupported. Do not describe a browser preview as a native phone installation.

## Boundaries

| Path | Responsibility |
| --- | --- |
| `index.html` | Only phone hardware/status chrome, map container, Your Map / Friends switcher, profile and decorative blur layers |
| `src/styles.css` | Phone fitting, dark glass materials, switcher, profile, progressive bottom blur and accessibility |
| `src/app.js` | Session map scope, profile state, fitting, cursor, map loading/error boundary |
| `src/map.js` | Persistent MapLibre instance, source lifecycle, geographic camera controller |
| `src/camera.js` | Coordinate validation, world bounds, reduced-motion camera options |
| `src/model.js` | Calendar helpers retained for the future timeline; no sample data |
| `assets/map-style.json` | Tracked dark vector style, elevation source, globe projection and atmospheric shader settings |
| `scripts/vendor.mjs` | Pinned SDK/worker distribution preparation |
| `scripts/serve.mjs`, `scripts/build.mjs` | Local serving and static packaging |
| `tests/` | Calendar semantics, geographic camera boundaries and SDK style validation |

## Map rendering, typography and gestures

One MapLibre canvas renders stylized cartography at every zoom. OpenFreeMap/OpenMapTiles/OpenStreetMap provide geographic vectors. Mapzen Terrain Tiles from AWS supply Terrarium elevation to `color-relief` and `hillshade` layers. These produce coloured land and relief lighting at world/regional zoom, while the SDK atmospheric scattering shader supplies the globe rim. CSS supplies dark space behind the transparent canvas. No photographic Earth source remains.

Colours interpolate continuously across zoom 3–13: deep blue water and teal elevation colours at world scale gradually become charcoal land, muted grey buildings and dark quiet water at street level. Relief opacity reduces with detail; geometry remains on the same geographic map. This supersedes the earlier NASA-to-vector experiment, which the user rejected as abrupt.

`assets/fonts/` contains official Allo 1.1.1 Regular, Medium and Semibold WOFF2 files plus the SIL OFL license. CSS defaults the interface to Medium. The map style declares `font-faces` for `Allo Medium` and applies that font to every text symbol layer. MapLibre 6.20's local font-face renderer loads the actual static Medium file; CSS alone cannot style vector-map labels. Latin range U+0000–024F uses Allo. Other scripts use OpenFreeMap Noto glyphs through a narrowly scoped Glyphs request transform. Do not redirect local font-file requests.

The map includes a `fill-extrusion` layer on real `building` vectors. At zoom 14–15, heights interpolate from flat to `render_height`/`height`, with a small 5m minimum/fallback when data is missing. `render_min_height` supplies bases. Faces use muted neutral grey and directional light against the dark map; known footprints/heights are preserved, but complete measured building coverage is not guaranteed. This is simple vector extrusion, not photogrammetry.

The SDK handles pan, rotation, touch pinch and two-finger pitch. Right-drag/Control-drag and Shift+arrows tilt/rotate; max pitch is 70°. Canvas rendering uses an antialiased 2×–3× pixel ratio for crisp text and geometry. Wheel input uses an explicit accumulated target because native SDK wheel handling caps large bursts. Delta modes are normalized, zoom deltas are bounded to 4.5 levels per event, and 150ms interruptible centre-anchored easing retains fine motion. Around-point easing is not supported by the SDK's globe camera. Reduced motion disables easing. Native pinch uses rate 1.3. `Home` frames Earth; `End` returns to Toronto.

Zoom range is 0.7–20, keeping the complete Earth readable rather than allowing a tiny distant globe. SDK globe latitude/zoom adjustments can affect reported values, so verify the actual geographic view. DOM `data-zoom`, `data-pitch`, `data-moving`, coordinates and state expose camera diagnostics for browser QA without global application objects.

Live services: `tiles.openfreemap.org` for vector metadata/tiles, glyphs and sprites; `s3.amazonaws.com/elevation-tiles-prod` for elevation. Both require Internet. Provider attribution remains available, with terrain source credits in `assets/terrain-attribution.html`. MapLibre and Allo licenses are packaged. There are no API keys or user media uploads.

## UI scope and overlays

The permanent Your Map / Friends segmented control changes local session scope without recreating the map or moving the camera. Both scopes currently have no memory layers. Friends has no seeded accounts, shared media or backend access; future data integration must use intentional permissions. The accessible radio group uses roving focus with arrow, Home and End keys. The profile is the only expandable popover; its personal-map entry selects Your Map and closes it.

`#map` and `#screen` expose `data-map-scope="personal|friends"`. A changed selection dispatches a bubbling `map-scope-change` event from `#map`, with `event.detail.scope` set to the selected value. Future media layers can read the initial attribute and subscribe to that event while retaining the existing controller.

Progressive bottom blur uses stacked backdrop-filter layers with graduated masks. These layers ignore pointer input, and attribution stays above them. The selected segment and profile transitions respect reduced motion.

## Future teammate integration

```js
import { createMemoryMap } from './map.js';
const controller = createMemoryMap(document.querySelector('#map'));
await controller.ready;
await controller.flyTo({ longitude: 2.1734, latitude: 41.3851, zoom: 13 });
// controller.map is the persistent SDK instance for GeoJSON sources/markers.
```

The app already creates the instance; new modules should receive that controller rather than create a second map. `flyTo` validates finite coordinates, normalizes longitudes, bounds zoom/duration, honours reduced motion and interrupts previous flights. For timeline scrubbing, debounce or coalesce camera targets; do not queue long flights for every intermediate day. Keep memory objects in geographical coordinates and cap marker DOM work for large collections.

No media layers or fake memories are mounted. Old prototype local-storage notes are no longer read or shown; existing storage was not erased. The user's teammate will supply photos, annotations, audio and videos later. Original/upload dates, mixed media, sharing and map association requirements still apply.

## Proposed production data model

This is conceptual; it is not a deployed database schema.

| Entity | Suggested fields and constraints |
| --- | --- |
| User | `id`, `displayName`, optional `avatarUrl` |
| Map | `id`, `name`, `kind: personal/group`, `ownerId`, default visibility |
| Membership | `mapId`, `userId`, `role`, invitation/access state |
| Friendship | User pair, invitation state; friendship does not grant global access |
| Memory | `id`, `creatorId`, `latitude`, `longitude`, optional `placeName`, `experiencedOn` (YYYY-MM-DD), optional original local time/timezone, `createdAt` (upload timestamp), `types[]`, optional `title`, `description`, `peopleIds[]`, visibility |
| Attachment | `id`, `memoryId`, media kind, URI, ordering, alt/caption, optional duration/transcript |
| MemoryMap | `memoryId`, `mapId`, intentional sharing/access state; supports many-to-many |

A memory may contain mixed media. Historical date-only memories must not invent exact times. Production permissions must be enforced by a server, not just hidden UI. Removal/unsharing must revoke access appropriately. Validate media and storage limits when real uploads are introduced.

## Persistence, accounts and collaboration

This map foundation has no persistence adapter, account system, invitation flow, permissions enforcement or cross-device backend. The profile's private-default label describes intended product behaviour, not deployed server access controls. Evaluate shared storage/authentication with the team when authentic media integration needs it.

## Verification

Run syntax checks, camera/calendar tests, SDK style validation and static build. Browser-check actual vector tiles, styled globe relief and atmosphere, continuous zoom styling, pan/rotation/tilt, building volumes, Allo glyph loading, both switcher scopes and keyboard selection, profile, Escape/Tab behaviour, bottom-blur gesture pass-through and attribution readability, narrow viewport and map readiness/errors. Check browser console for resource/shader failures. The map must remain one mounted canvas through these interactions.

References: [MapLibre installation](https://maplibre.org/maplibre-gl-js/docs/), [globe atmosphere](https://maplibre.org/maplibre-gl-js/docs/examples/display-a-globe-with-an-atmosphere/), [OpenFreeMap quick start](https://openfreemap.org/quick_start/), [Mapzen elevation data](https://registry.opendata.aws/terrain-tiles/), [Allo](https://allo.joshpuckett.me/).

Map labels use pale foregrounds with dark halos at every zoom; halo blur is zero. The dark palette does not invert labels when transitioning from globe to streets. Highway shields are removed and motorway/trunk strokes are narrower neutral context.
