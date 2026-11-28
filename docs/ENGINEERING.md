# Engineering context

## Current architecture

The initial repository was empty. The first dependency-free illustrated screen study has been superseded by the user's explicit request for a real worldwide map and a phone-only presentation. The runtime remains native HTML/CSS/JavaScript modules, now with **MapLibre GL JS 6.20.0** as the pinned geographic renderer. Vanilla modules are now confirmed as the frontend approach (DECISIONS, "Demo build"). No backend. Build-level detail (ownership, data fixtures, miniature pipeline, flight sequence, media limits) lives in [CLAUDE.md](../CLAUDE.md).

MapLibre was selected for real coordinate projection, continuous globe rendering, interruptible camera movement, custom styling and support for future geographic media layers. Mapbox was considered; the current MapLibre/OpenFreeMap/Mapzen combination works without an access token or account while providing both street-level geometry and a styled cartographic globe. Apple MapKit is not integrated; the vector style is Apple-inspired, not an exact reproduction of proprietary Apple data or rendering.

## Setup and commands

Node 22+ (Vercel no longer builds on Node 20):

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
| `index.html` | Phone hardware/status chrome, map container, My Map / Friends switcher, profile, blur layers, plus entry and add chooser; mount points for tray and timeline |
| `src/styles.css` | Phone fitting, dark glass materials, switcher, profile, progressive blur, lifted map/add-tray transition, globe backdrop (stars, glow) and accessibility |
| `src/app.js` | Composition root: session map scope, profile state, creation hook, fitting, cursor, map loading/error boundary; creates the one map controller and passes it to the modules below |
| `src/creation.js` | Continuous tray lift, snap points, type selection, modal focus and pointer/keyboard controls |
| `src/status.css` | Fixed progressive top blur and simulated system status typography/icon proportions |
| `src/map.js` | Persistent MapLibre instance, source lifecycle, geographic camera controller |
| `src/camera.js` | Coordinate validation, world bounds, reduced-motion camera options (adding optional pitch/bearing) |
| `src/places.js` | Static City/Place fixtures for the real trip; render lookup from `assets/renders/manifest.json` |
| `src/markers.js` | Miniature place markers (camera-facing, base-anchored, sized by zoom) and city stacks below zoom 9; memory thumbnails pending |
| `src/sky.js` | Space backdrop: twinkling stars and globe-sized atmospheric glow |
| `src/sun.js` | Real-time sunlight: atmosphere/night shade on the globe, local sun light for 3D buildings at street zoom |
| `src/tilt.js` | Zoom-driven camera: tilts gradually from top-down to an isometric 40° pitch + 45° turn at z18 (curve in `src/camera.js`) |
| `src/city.js`, `src/trees.js` | Street-zoom cartoon city details: round trees (custom WebGL layer), lampposts and shadows, crosswalks, fixed-size windows |
| `src/footprints.js` | Removes the grey box under visited places and measures their footprint for real-size miniatures |
| `src/flight.js` *(planned)* | Cancellable city-to-city plane flight: globe pull-out, great-circle arc, settle |
| `src/timeline.js` *(planned)* | Opt-in daily timeline ruler, date jump, day → camera/marker state |
| `src/tray.js`, `src/detail.js` *(planned)* | Reusable accessible sheet; building detail contents and media players |
| `src/model.js` | Calendar helpers, HTML escaping; adding `greatCircle()`/`bearing()` geo helpers |
| `assets/map-style.json` | **Day** globe style: natural green/blue vector style, relief sources, globe projection, atmosphere |
| `assets/map-style-night.json` | **Night** globe style (Raghav's dark style); time-of-day switching is pending in `src/map.js` |
| `assets/renders/`, `assets/memories/` *(planned)* | Pre-rendered miniature WebP sprites; converted authentic team media |
| `assets/icons/mingcute/` | Locally hosted official filled SVG subset and license; no icon runtime dependency |
| `scripts/vendor.mjs` | Pinned SDK/worker distribution preparation |
| `scripts/serve.mjs`, `scripts/build.mjs` | Local serving and static packaging |
| `tests/` | Calendar semantics, geographic camera boundaries, SDK style validation; adding geo-helper and fixture-integrity tests |

## Map rendering, typography and gestures

One MapLibre canvas renders stylized cartography at every zoom. OpenFreeMap/OpenMapTiles/OpenStreetMap provide geographic vectors. Mapzen Terrain Tiles from AWS supply Terrarium elevation to `color-relief` and `hillshade` layers. These produce coloured land and relief lighting at world/regional zoom, while the SDK atmospheric scattering shader supplies the globe rim. CSS supplies dark space behind the transparent canvas. No photographic Earth source remains.

Colours interpolate continuously across zoom 3–13: deep blue water and teal elevation colours at world scale gradually become charcoal land, muted grey buildings and dark quiet water at street level. Relief opacity reduces with detail; geometry remains on the same geographic map. This supersedes the earlier NASA-to-vector experiment, which the user rejected as abrupt.

`assets/fonts/` contains official Allo 1.1.1 Regular, Medium and Semibold WOFF2 files plus the SIL OFL license. CSS defaults the interface to Medium. The map style declares `font-faces` for `Allo Medium` and applies that font to every text symbol layer. MapLibre 6.20's local font-face renderer loads the actual static Medium file; CSS alone cannot style vector-map labels. Latin range U+0000–024F uses Allo. Other scripts use OpenFreeMap Noto glyphs through a narrowly scoped Glyphs request transform. Do not redirect local font-file requests.

The map includes a `fill-extrusion` layer on real `building` vectors. At zoom 14–15, heights interpolate from flat to `render_height`/`height`, with a small 5m minimum/fallback when data is missing. `render_min_height` supplies bases. Faces use muted neutral grey and directional light against the dark map; known footprints/heights are preserved, but complete measured building coverage is not guaranteed. This is simple vector extrusion, not photogrammetry.

The SDK handles pan, rotation, touch pinch and two-finger pitch. Right-drag/Control-drag and Shift+arrows tilt/rotate; max pitch is 70°. Canvas rendering uses an antialiased 2×–3× pixel ratio for crisp text and geometry. Wheel input uses an explicit accumulated target because native SDK wheel handling caps large bursts. Delta modes are normalized, zoom deltas are bounded to 4.5 levels per event, and 150ms interruptible centre-anchored easing retains fine motion. Around-point easing is not supported by the SDK's globe camera. Reduced motion disables easing. Native pinch uses rate 1.3. `Home` frames Earth; `End` returns to Toronto.

Zoom range is 0.7–20, keeping the complete Earth readable rather than allowing a tiny distant globe. SDK globe latitude/zoom adjustments can affect reported values, so verify the actual geographic view. DOM `data-zoom`, `data-pitch`, `data-moving`, coordinates and state expose camera diagnostics for browser QA without global application objects.

Live services: `tiles.openfreemap.org` for vector metadata/tiles, glyphs and sprites; `s3.amazonaws.com/elevation-tiles-prod` for elevation. Both require Internet. Provider attribution starts collapsed behind the small info button, keeping credit text out of the internal design preview; tapping or keyboard-activating the button reveals the full credits. Source updates and resizing preserve that choice. Terrain source credits are also in `assets/terrain-attribution.html`. MapLibre and Allo licenses are packaged. There are no API keys or user media uploads. The optional live-generation stretch would add a server-side key in Vercel env only.

## UI scope and overlays

The permanent My Map / Friends segmented control changes local session scope without recreating the map or moving the camera. Both scopes currently have no memory layers. Friends has no seeded accounts, shared media or backend access; future data integration must use intentional permissions. The accessible radio group uses roving focus with arrow, Home and End keys. The profile remains a nonmodal popover: photo, name/username, Friends and Account rows, each opening an in-card screen (see INTERACTIONS). It no longer links to the map. The add chooser is a separate modal surface.

`#map` and `#screen` expose `data-map-scope="personal|friends"`. A changed selection dispatches a bubbling `map-scope-change` event from `#map`, with `event.detail.scope` set to the selected value. Media layers (markers) read the initial attribute and subscribe to that event while retaining the existing controller.

Progressive bottom blur uses six stacked backdrop-filter layers with graduated masks. `src/status.css` mirrors that stack in a fixed 76px top region, ending at the product controls. Both ignore pointer input; attribution stays above the bottom blur. Status text uses the system/SF stack at 17px/600 rather than Allo, within a simulated 59px status bar and 124×36px island. The selected segment, profile and add transitions respect reduced motion.

The add entry uses the same glass material as the switcher. Opening its chooser stops the active camera animation, makes the existing map surface inert and transforms that surface into a lifted, dimmed card above the black tray. It does not resize or remount the map. Closing restores the surface, input and focus to the entry. The lifted surface is explicitly clipped over pure black with a subtle 10%-white lower border. Tab focus stays within the open chooser.

`src/creation.js` drives live CSS variables from one lift value: 0px closed, 294px standard and 450px expanded. Translation/scale, dimming, subtle map blur, handle position, option opacity/saturation and row heights all follow that value. The expanded state grows rows within the available area. Layout maintains an 8px gap, 4px handle mark and 8px gap between the card and first option, with 4px row gaps. Drag input uses the visible transform when interrupting an animation, pointer capture, frame-coalesced updates and mild resistance above maximum expansion. Release uses position plus recent velocity to select a snap point.

The handle closes on tap/Enter, expands on ArrowUp, and steps from expanded to standard to closed on ArrowDown. Escape and clicking the raised map also close. Direct manipulation remains available with reduced motion; snap transitions are removed. Hover styling is deliberately absent.

The user confirmed the four type choices: Photos, Note, Audio and Video. `src/creation.js` exposes `initCreationTray({ onOpen })`; the app uses its opening hook to close the profile and stop the map. Choice activation updates `#add-tray.dataset.memoryType` and dispatches a bubbling `memory-type-select` event from `#add-tray`. Its detail is `{ type: 'photo' | 'note' | 'audio' | 'video', scope: 'personal' | 'friends' }`, providing the boundary for later editor integration. No media source, file input, capture API, permission request, upload or persistence is connected. Keep the real creation flow behind this boundary until its individual states are designed.

The bottom blur sits under the future timeline; the timeline must stay above it and remain interactive.

## Demo build integration

```js
import { createMemoryMap } from './map.js';
const controller = createMemoryMap(document.querySelector('#map'));
await controller.ready;
await controller.flyTo({ longitude: 2.1734, latitude: 41.3851, zoom: 13 });
// controller.map is the persistent SDK instance for GeoJSON sources/markers.
```

`src/app.js` already creates the instance. New modules (`markers`, `flight`, `timeline`, `detail`) receive that controller and must not create a second map. `flyTo` validates finite coordinates, normalises longitudes, bounds zoom and duration, honours reduced motion and interrupts previous flights. Pitch and bearing follow zoom (`pitchForZoom`/`bearingForZoom` in `src/camera.js`, eased by `src/tilt.js`): flat to zoom 8, then up to a 40° pitch and 45° turn at zoom 18. Callers don't pass pitch; to opt out, pass `{ autoTilt: true }` as eventData. Planned controller additions: `fitPlaces(places)` (fit-bounds with UI padding) and `stop()`.

**Miniatures:** pre-rendered transparent WebP sprites in MapLibre HTML `Marker`s (`anchor: 'bottom'`, viewport pitch/rotation alignment so they billboard toward the camera, `opacityWhenCovered: 0` on the globe's far side). Each marker is a named, focusable `<button>`. Size follows zoom through one CSS variable, updated once per frame. Below about zoom 9, a city-stack marker replaces that city's place markers by toggling classes, without remounting. Real-time 3D models (three.js/glTF) were rejected for dependency weight, globe camera sync and mobile cost (DECISIONS).

**Flights:** a cancellable async sequence (`AbortController`) of globe pull-out, then a plane marker animated with `requestAnimationFrame` along a great-circle GeoJSON line, then `fitPlaces`. Any new selection or user gesture aborts it, and the camera jumps to the target. Flights are never queued. Reduced motion skips straight to the target bounds. Debounce timeline scrubbing before moving the camera.

**Media:** static files only. `scripts/serve.mjs` serves `.webp`, `.mp4`, `.m4a`, `.mp3`, `.webm`. Video uses `playsinline muted` with explicit controls and posters. Audio never autoplays. Limits and conversion commands are in CLAUDE.md §6–7.

## Proposed production data model

This is conceptual; it is not a deployed database schema.

| Entity | Suggested fields and constraints |
| --- | --- |
| User | `id`, `displayName`, optional `avatarUrl` |
| Map | `id`, `name`, `kind: personal/group`, `ownerId`, default visibility |
| Membership | `mapId`, `userId`, `role`, invitation/access state |
| Friendship | User pair, invitation state; friendship does not grant global access |
| Place | `id`, `name`, `latitude`, `longitude`, `city`, `category`, optional miniature render; memories reference a place instead of duplicating coordinates |
| Memory | `id`, `creatorId`, `placeId` (or `latitude`/`longitude`), optional `placeName`, `experiencedOn` (YYYY-MM-DD), optional original local time/timezone, `createdAt` (upload timestamp), `types[]`, optional `title`, `description`, `peopleIds[]`, visibility |
| Attachment | `id`, `memoryId`, media kind, URI, ordering, alt/caption, optional duration/transcript |
| MemoryMap | `memoryId`, `mapId`, intentional sharing/access state; supports many-to-many |

A memory may contain mixed media. Historical date-only memories must not invent exact times. Production permissions must be enforced by a server, not just hidden UI. Removal/unsharing must revoke access appropriately. Validate media and storage limits when real uploads are introduced.

## Persistence, accounts and collaboration

This map foundation has no persistence adapter, account system, invitation flow, permissions enforcement or cross-device backend. The profile's private-default label describes intended product behaviour, not deployed server access controls. Evaluate shared storage/authentication with the team when authentic media integration needs it.

## Verification

Run syntax checks, camera/calendar/geo/fixture tests, SDK style validation and static build. Browser-check actual vector tiles, day and night globe styles, relief and atmosphere, star twinkle (and its absence under reduced motion), pan/rotation/tilt, building boxes, Allo glyph loading, both switcher scopes and keyboard selection, profile, Escape/Tab behaviour, top/bottom-blur gesture pass-through and attribution readability, add-tray continuous drag/expanded rows/velocity snapping/selection/dismissal, background inertness, modal focus return, handle keyboard controls, narrow viewport and map readiness/errors. For the demo build also check marker tap/focus, city-stack gathering, tray focus handling, timeline arrows/date jump, interrupted and reduced-motion flights, and media playback on iPhone Safari over mobile data. Check browser console for resource/shader failures. The map must remain one mounted canvas through these interactions.

References: [MapLibre installation](https://maplibre.org/maplibre-gl-js/docs/), [globe atmosphere](https://maplibre.org/maplibre-gl-js/docs/examples/display-a-globe-with-an-atmosphere/), [OpenFreeMap quick start](https://openfreemap.org/quick_start/), [Mapzen elevation data](https://registry.opendata.aws/terrain-tiles/), [Allo](https://allo.joshpuckett.me/).

Map labels use pale foregrounds with dark halos at every zoom; halo blur is zero. The dark palette does not invert labels when transitioning from globe to streets. Highway shields are removed and motorway/trunk strokes are narrower neutral context.
