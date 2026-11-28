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
| `index.html` | Phone hardware/status chrome, persistent map surface, switcher, profile, blur layers, plus entry and add chooser |
| `src/styles.css` | Phone fitting, dark glass materials, switcher, profile, progressive blur, lifted map/add-tray transition and accessibility |
| `src/app.js` | Session map scope, split-camera padding, draft/placement integration, profile state, fitting, cursor and map loading/error boundary |
| `src/creation.js` | Continuous tray lift, snap points, chooser/editor visibility, focus and pointer/keyboard controls |
| `src/memory-composer.js`, `src/memory-composer.css` | Photo/video grids, note editor, audio integration, review/trim controls, draft lifecycle and confirmation |
| `src/audio-recorder.js`, `src/audio-recorder.css` | Explicit local microphone recording, waveform/timer, pause/resume/stop, cleanup and error states |
| `src/demo-library.js`, `assets/demo/` | Local photo/video examples, approximate demo coordinates, video posters and source/license documentation |
| `src/media-tiles.css` | Shared framed, tilted media-tile treatment for chooser and content |
| `src/memory-layer.js`, `src/memory-layer.css` | Draft target, session-only geographic media markers and spin/drop placement animation |
| `src/place/` | Place view, self-contained: `place.js` (`createPlaceView(screen, map)`: open/close, camera save/restore, sheet markup, Back button; `select(place)` is passed to `createPlaceMarkers({ onSelect })`), `entry.js`/`entry.css` (entry page: header, framed photo, time, inactive-unless-audio play control, annotation; `formatClockTime`), `fixtures.js` (`PLACE_ENTRIES` keyed by shared place id; STC mockup text; Nov 28 photo/time/annotation), `place.css` (sheet/rows; hides top controls and plus pill on that screen). Places without entries fall back to the markers' default fly-in |
| `src/status.css` | Fixed progressive top blur and simulated system status typography/icon proportions |
| `src/map.js` | Persistent MapLibre instance, source lifecycle, geographic camera controller |
| `src/camera.js` | Coordinate validation, world bounds, reduced-motion camera options |
| `src/model.js` | Calendar helpers retained for the future timeline; no sample data |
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
| `assets/map-style-night.json` | **Night** globe style (Raghav's dark style); time-of-day switching is pending in `src/map.js` |
| `assets/renders/`, `assets/memories/` *(planned)* | Pre-rendered miniature WebP sprites; converted authentic team media |
| `assets/map-style.json` | **Day** globe style: natural green/blue vector style, relief sources, globe projection, atmosphere |
| `assets/icons/mingcute/` | Locally hosted official filled SVG subset for general actions and license; no icon runtime dependency |
| `assets/media/` | Original sample illustration for decorative chooser previews; not map memory data |
| `scripts/vendor.mjs` | Pinned SDK/worker distribution preparation |
| `scripts/serve.mjs`, `scripts/build.mjs` | Local serving and static packaging |
| `scripts/http-range.mjs` | Byte-range parsing for seekable local video, covered by parser and HTTP delivery tests |
| `tests/` | Calendar semantics, geographic camera boundaries and SDK style validation |

## Map rendering, typography and gestures

One MapLibre canvas renders stylized cartography at every zoom. OpenFreeMap/OpenMapTiles/OpenStreetMap provide geographic vectors. Mapzen Terrain Tiles from AWS supply Terrarium elevation to `color-relief` and `hillshade` layers. These produce coloured land and relief lighting at world/regional zoom, while the SDK atmospheric scattering shader supplies the globe rim. CSS supplies dark space behind the transparent canvas. No photographic Earth source remains.

Colours interpolate continuously across zoom 3–13: deep blue water and teal elevation colours at world scale gradually become charcoal land, muted grey buildings and dark quiet water at street level. Relief opacity reduces with detail; geometry remains on the same geographic map. This supersedes the earlier NASA-to-vector experiment, which the user rejected as abrupt.

`assets/fonts/` contains official Allo 1.1.1 Regular, Medium and Semibold WOFF2 files plus the SIL OFL license. CSS defaults the interface to Medium. The map style declares `font-faces` for `Allo Medium` and applies that font to every text symbol layer. MapLibre 6.20's local font-face renderer loads the actual static Medium file; CSS alone cannot style vector-map labels. Latin range U+0000–024F uses Allo. Other scripts use OpenFreeMap Noto glyphs through a narrowly scoped Glyphs request transform. Do not redirect local font-file requests.

The map includes a `fill-extrusion` layer on real `building` vectors. At zoom 14–15, heights interpolate from flat to `render_height`/`height`, with a small 5m minimum/fallback when data is missing. `render_min_height` supplies bases. Faces use muted neutral grey and directional light against the dark map; known footprints/heights are preserved, but complete measured building coverage is not guaranteed. This is simple vector extrusion, not photogrammetry.

The SDK handles pan, rotation, touch pinch and two-finger pitch. Right-drag/Control-drag and Shift+arrows tilt/rotate; max pitch is 70°. Canvas rendering uses an antialiased 2×–3× pixel ratio for crisp text and geometry. Wheel input uses an explicit accumulated target because native SDK wheel handling caps large bursts. Delta modes are normalized, zoom deltas are bounded to 4.5 levels per event, and 150ms interruptible centre-anchored easing retains fine motion. Around-point easing is not supported by the SDK's globe camera. Reduced motion disables easing. Native pinch uses rate 1.3. `Home` frames Earth; `End` returns to Toronto.

Zoom range is 0.7–20, keeping the complete Earth readable rather than allowing a tiny distant globe. SDK globe latitude/zoom adjustments can affect reported values, so verify the actual geographic view. DOM `data-zoom`, `data-pitch`, `data-moving`, coordinates and state expose camera diagnostics for browser QA without global application objects.

Live services: `tiles.openfreemap.org` for vector metadata/tiles, glyphs and sprites; `s3.amazonaws.com/elevation-tiles-prod` for elevation. Both require Internet. Provider attribution starts collapsed behind the small info button, keeping credit text out of the internal design preview; tapping or keyboard-activating the button reveals the full credits. Source updates and resizing preserve that choice. Terrain source credits are also in `assets/terrain-attribution.html`. MapLibre and Allo licenses are packaged. There are no API keys or user media uploads. The optional live-generation stretch would add a server-side key in Vercel env only.

## UI scope and overlays

The permanent My Map / Friends segmented control changes local session scope without recreating the map or moving the camera. My Map starts empty and displays only additions confirmed during the current session. Friends has no seeded accounts, shared media or backend access and remains empty; creating a private memory is not a shared contribution. Future data integration must use intentional permissions. The accessible radio group uses roving focus with arrow, Home and End keys. The profile remains a nonmodal popover with an internal view stack for photo, friends and account screens; it no longer links to the map. Creation uses a split surface with the map above; map input must remain available when it is part of location review.

`#map` and `#screen` expose `data-map-scope="personal|friends"`. A changed selection dispatches a bubbling `map-scope-change` event from `#map`, with `event.detail.scope` set to the selected value. Media layers (markers) read the initial attribute and subscribe to that event while retaining the existing controller.

Progressive bottom blur uses six stacked backdrop-filter layers with graduated masks. `src/status.css` mirrors that stack in a fixed 76px top region, ending at the product controls. Both ignore pointer input; attribution stays above the bottom blur. Status text uses the system/SF stack at 17px/600 rather than Allo, within a simulated 59px status bar and 124×36px island. The selected segment, profile and add transitions respect reduced motion.

The add entry uses the switcher’s glass material. Opening stops the active camera animation and lifts/scales the same map surface over a black lower pane. It does not create another map. The upper surface stays clear and undimmed throughout the chooser, editors and review; this supersedes the original dim/blur coupling. Pure-black corners and the subtle 10%-white lower border remain. Closing restores the full map surface and focus to the entry.

`src/creation.js` owns the lift and chooser/editor visibility; `src/memory-composer.js` owns the editor progression. Pointer capture and frame-coalesced updates keep the handle/card coupled during dragging; release snaps using position and recent velocity. Keep the 8px/4px/8px handle rhythm and 4px chooser row gaps. Option fade/desaturation can follow dismissal, but neither whole-map dimming nor blur should return. Preserve keyboard equivalents, Escape, focus entry/return and reduced-motion behavior. Location review includes an interactive upper map rather than an inert backdrop. Hover styling is deliberately absent.

The app synchronizes map camera padding to the visible transformed surface, keeping the geographic centre beneath the draft tile. Demo camera flights and cancellation restoration wait for split resizing to settle because MapLibre padding changes interrupt active camera animations. Back/Cancel invalidates pending previews; confirmed placements retain their final location when the map returns to full height.

The profile card retains the teammate’s photo, friends and account screens. Photo selection is an explicit local file picker; its preview and email/phone values last only for the session. Friend search/requests/management show honest empty states without an account service. Password submission validates and clears fields but does not change or store a password. The card no longer links to the map, and its former Private by default tag is removed. No hover effects are used. Profile view state, local Blob photo URL and in-memory contact values live in `src/app.js`; Back/Escape returns through the view stack and closing resets the main view.

## Creation stages and data boundaries

The user confirmed Photos, Note, Audio and Video. Type selection now enters an editor instead of ending at a chooser highlight. The existing app supplies its persistent map controller to creation/marker work; do not mount a second renderer or introduce another state framework.

`src/demo-library.js` exports `demoPhotos` and `demoVideos`. Entries use `{ id, type, src, thumbnail, alt, location: { longitude, latitude, placeName }, locationSource: 'demo', duration? }`. URLs reference local `assets/demo/` files. Eight photos and three playable H.264 videos with posters total approximately 5.5 MB; attribution and license details live in that directory’s README. `duration` is measured in seconds. Locations are manually assigned approximations within the source’s named region, not EXIF, exact camera positions or device location. This is a curated demo library, not an operating-system media picker.

Photo/video selection leads to a content preview and proposed location. The video start/end controls preview a range over the same source; keep trim metadata separate from source duration and do not claim file cropping, re-encoding or export. Notes use a local textarea, rejecting empty/whitespace-only content before review. No content is sent to a server.

`mountAudioRecorder(container, { onComplete })` in `src/audio-recorder.js` requests `getUserMedia` only after Record. `MediaRecorder` captures a local Blob using a supported MIME type. Web Audio measures signal energy at 20Hz, applies attack/release smoothing and collects 160ms history bins. The red history moves left beneath a fixed cursor; this is amplitude, not pitch detection. Active recording time excludes paused intervals. Stop finalizes the recording and releases media tracks; cancellation/unmount also stops tracks, timers and audio resources. Denied permission or unavailable APIs/devices show honest error states. Browser microphone capture requires a secure context (localhost qualifies) and user permission; do not represent a synthetic test stream as a physical microphone test.

All four types converge on location review. Use the clear upper map and a fixed centre target to adjust the draft geographically by panning. Photos/videos initially use demo coordinates; notes/audio use a proposed map position. Confirm/add creates a private session record; no device geolocation is requested. Original experience-date editing is not present, so do not infer a capture date from the current time or conflate it with an addition timestamp.

## Media tiles and session placement

`createMediaTile` in `src/memory-layer.js` shares the chooser’s white frame, dark inner edge, shadow and tilt. A photo uses its actual local image; a note uses the entered text; audio uses the waveform treatment; video uses its poster and a play symbol. Decorative chooser artwork remains separate from memory data.

`createMemoryLayer({ getMapController, screen })` owns draft display, geographic MapLibre markers and placement motion through `showDraft`, `clearDraft`, `place` and `destroy`. Coordinates remain longitude/latitude. Marker position is map-owned; the child tile handles visual motion. A temporary clone floats, turns in perspective and drops to the marker; camera movement interrupts the flight so the final tile remains geographically correct. Reduced motion skips spin/travel. The layer handles session scope and owns retained Blob URLs, revoking them on teardown.

The map initially contains no memory markers. Additions exist only in browser memory, have no backend or durable local-storage adapter and disappear on reload. Friends stays empty. Marker tiles demonstrate placement; piles, zoom clustering and complete memory-detail/management flows remain deferred.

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

The session media layer is separate from the map renderer and starts empty. Old initial-prototype local-storage notes are not read or shown; existing storage was not erased. The teammate can replace the authorized demo library with authentic photos, annotations, audio and videos later. Original/upload dates, mixed media, sharing and map association requirements still apply to that integration.

The STC place view (`src/place/`) uses text-only design fixtures from the user's mockup. It receives the existing map instance (`createPlaceView($('#screen'), memoryMap.map)`) rather than creating a second map, and injects its own sheet, Back button and stylesheet, so `index.html` and `map.js` are unchanged.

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

The creation prototype retains confirmed records and recording Blob URLs only for the current browser session. It has no persistence adapter, account system, invitation flow, server permissions enforcement or cross-device backend. The former profile private-default tag has been removed; private defaults remain product intent rather than deployed server access controls. Evaluate shared storage/authentication with the team when authentic media integration needs it.

## Verification

Run syntax checks, camera/calendar/geo/fixture tests, SDK style validation and static build. Browser-check actual vector tiles, day and night globe styles, relief and atmosphere, star twinkle (and its absence under reduced motion), pan/rotation/tilt, building boxes, Allo glyph loading, both switcher scopes and keyboard selection, profile, Escape/Tab behaviour, top/bottom-blur gesture pass-through and attribution readability, add-tray continuous drag/expanded rows/velocity snapping/selection/dismissal, background inertness, modal focus return, handle keyboard controls, narrow viewport and map readiness/errors. For the demo build also check marker tap/focus, city-stack gathering, tray focus handling, timeline arrows/date jump, interrupted and reduced-motion flights, and media playback on iPhone Safari over mobile data. Check browser console for resource/shader failures. The map must remain one mounted canvas through these interactions.

For creation, check chooser drag/snaps and keyboard dismissal; every photo/video selection and back path; clear upper map in every stage; location adjustment by panning; empty-note gating; video playback and valid trim ranges; audio idle/permission/record/pause/resume/stop/review/error/cancel states; stream cleanup; personal marker placement, scope visibility and reload reset; placement under camera interruption; reduced motion and a narrow viewport. Confirm focus entry/return and upper-map keyboard access. Check console/resource errors and local asset paths. Test microphone permission denial and physical capture separately from any synthetic automation stream. These are acceptance checks, not a claim that verification has already passed.

References: [MapLibre installation](https://maplibre.org/maplibre-gl-js/docs/), [globe atmosphere](https://maplibre.org/maplibre-gl-js/docs/examples/display-a-globe-with-an-atmosphere/), [OpenFreeMap quick start](https://openfreemap.org/quick_start/), [Mapzen elevation data](https://registry.opendata.aws/terrain-tiles/), [Allo](https://allo.joshpuckett.me/).

Map labels use pale foregrounds with dark halos at every zoom; halo blur is zero. The dark palette does not invert labels when transitioning from globe to streets. Highway shields are removed and motorway/trunk strokes are narrower neutral context.
