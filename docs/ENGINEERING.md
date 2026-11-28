# Engineering context

## Current architecture

The initial repository was empty. The first dependency-free illustrated screen study has been superseded by the user's explicit request for a real worldwide map and a phone-only presentation. The runtime remains native HTML/CSS/JavaScript modules, now with **MapLibre GL JS 6.20.0** as the pinned geographic renderer. Vanilla modules are now confirmed as the frontend approach (DECISIONS, "Demo build"). No backend. Build-level detail (ownership, data fixtures, legacy miniature pipeline, flight sequence, media limits) lives in [CLAUDE.md](../CLAUDE.md).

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
| `src/app.js` | Session map scope, exact-day filter/camera coordination, memory viewer, split-camera padding, draft/placement integration, profile state, fitting, cursor and map loading/error boundary |
| `src/creation.js` | Continuous tray lift, snap points, chooser/editor visibility, focus and pointer/keyboard controls |
| `src/memory-composer.js`, `src/memory-composer.css` | Media editors, Location search/selection, final review/date/trim controls and draft confirmation |
| `src/geocoder.js` | Photon forward/reverse geocoding, cancellation, caching and timeout handling |
| `src/media-metadata.js` | Local JPEG EXIF date extraction, cached reads and upload-day fallback; no filesystem dates |
| `src/audio-recorder.js`, `src/audio-recorder.css` | Explicit local microphone recording, waveform/timer, pause/resume/stop, cleanup and error states |
| `src/demo-library.js`, `assets/demo/`, `assets/memories/` | Authentic-first library, team place mappings, supplemental stock and source/provenance metadata |
| `src/media-tiles.css` | Shared framed, tilted media-tile treatment for chooser and content |
| `src/memory-layer.js`, `src/memory-layer.css`, `src/memory-stacks.js` | Geographic tiles, exact-day visibility, tactile overlap stacks, street-level fans, single-tile detail, draft target and arc/spring placement |
| `src/memory-viewer.js`, `src/memory-viewer.css` | Compact tap detail for photo/note/audio/video, explicit playback and cleanup |
| `src/demo-annotations.js`, `assets/demo/audio/` | Six illustrative notes and two synthetic voice-memo fixtures with explicit demo dates/provenance |
| `src/place/` | Place view, self-contained: `place.js` (`createPlaceView(screen, map)`: open/close, camera save/restore, sheet markup, Back button; same-place stack taps reach it through `memoryLayer`'s `onStackSelect` (`placeView.selectStack`), and single-tile taps through `onSelect` (`placeView.selectMemory(memory)` returns true to take over from the memory viewer); open/close animate tile `scale` (on the inner `.media-tile`, since the marker's own transform carries MapLibre's position), `easeTo` camera and sheet `translateY` over one 560ms duration; a `click` handler on the `buildings-3d` layer opens a place with entries when the tapped building's polygon contains that place's coordinate (`placeForBuildings`), on My Map only), `entry.js`/`entry.css` (entry page: header, framed photo, time, play ⇄ pause toggle (visual only until audio exists), annotation; `formatClockTime`; `animateEntryIn`/`animateEntryOut` use the Web Animations API to fly a framed copy between the map tile and the print's current pose, blurring the rest in or out), `voice.js` (`createVoiceLine`: audio element → AudioContext analyser → per-frame `detectPitch` autocorrelation → scrolling canvas line; `dispose()` on leaving), `print.js` (`makePrintInteractive`: pose → CSS variables, pointer/pinch/wheel/keyboard handling, flick inertia, flat toggle), `entries.js` (`entriesForPlace(placeId, memories)`: fixtures if present, else `entryFromMemory` over `memoryLayer.getMemories()` passed in as `createPlaceView(..., { getMemories })`), `fixtures.js` (`PLACE_ENTRIES` keyed by shared place id; STC mockup text; Nov 28 photo/time/annotation), `place.css` (sheet/rows; hides top controls and plus pill on that screen). Taps on other buildings do nothing |
| `src/status.css` | Fixed progressive top blur and simulated system status typography/icon proportions |
| `src/location.js` / `src/location.css` | Friends-only accented person circles, same-size mini-face clusters (pair/triangle/square/+N), scope animation, people sheet and personal-scope blue demo current/historical dot |
| `src/location-model.js` | Pure helpers: live/stale/paused status, relative times, distances, initials (tested in `tests/location.test.js`) |
| `src/demo-friends.js` | Labelled demo friends and your simulated position; replace with real data when accounts exist |
| `src/map.js` | Persistent MapLibre instance, source lifecycle, geographic camera controller |
| `src/camera.js` | Coordinate validation, world bounds, reduced-motion camera options |
| `src/model.js` | Shared calendar validation, local-day/date formatting and day arithmetic |
| `src/places.js` | Static City/Place fixtures for the real trip; render lookup from `assets/renders/manifest.json` |
| `src/markers.js` *(legacy, not installed)* | Removed building-miniature/city-stack implementation; do not mount from app startup |
| `src/sky.js` | Space backdrop: twinkling stars and globe-sized atmospheric glow |
| `src/sun.js` | Actual subsolar position for presented timeline time, finite bounded retargeting, 48 twilight caps and live-light reset |
| `src/tilt.js` | Zoom-driven camera: tilts gradually from top-down to an isometric 40° pitch + 45° turn at z18 (curve in `src/camera.js`) |
| `src/footprints.js` *(legacy, not installed)* | Former miniature footprint replacement; base 3D map buildings now remain intact |
| `src/flight-trail.js` | Raised fictional flight ribbons/dot in the existing MapLibre WebGL context; globe-scale altitude exaggeration, no idle loop |
| `src/timeline.js`, `src/timeline.css` | Full-width bottom daily ruler, distance-driven tick morphing, white All dot, tap reset, momentum/snap and input/accessibility |
| `src/timeline-model.js` | Equal calendar-day layout, timestamp interpolation, counts and exact-day filtering |
| `src/demo-location-history.js` | Deterministic fictional daily UTC stays/walks/drives/flights, never inferred from authentic media |
| `src/demo-trip-memories.js` | Assigns initial fixture dates to matching fictional visits, preserving original date provenance |
| `src/location-history-model.js` | Temporal position interpolation by ground-polyline distance or great-circle flight progress, plus recent trail construction |
| `src/location-history.js` | Input-driven 72-hour trail and blue-dot position updates; one persistent map, no real GPS |
| `src/demo-ground-routes.js`, `assets/demo/routes/ground-routes.json` | Offline Valhalla/OpenStreetMap ground-route cache for fictional history |
| `scripts/cache-demo-routes.mjs` | Offline cache generation; no routing requests during browser playback |
| `assets/map-style-night.json` | **Default dark** globe/street style; no automatic whole-style switching |
| `assets/renders/`, `assets/memories/` | Legacy unused miniature assets and active authentic team media; provenance in assets/README.md |
| `assets/map-style.json` | Retained optional natural green/blue style, not the startup palette |
| `assets/icons/mingcute/` | Locally hosted official filled SVG subset for general actions and license; no icon runtime dependency |
| `assets/media/` | Original sample illustration for decorative chooser previews; not map memory data |
| `scripts/vendor.mjs` | Pinned SDK/worker distribution preparation |
| `scripts/serve.mjs`, `scripts/build.mjs` | Local serving and static packaging |
| `scripts/http-range.mjs` | Byte-range parsing for seekable local video/audio, covered by parser and HTTP delivery tests |
| `tests/` | Calendar semantics, geographic camera boundaries and SDK style validation |

## Map rendering, typography and gestures

One MapLibre canvas renders stylized cartography at every zoom. OpenFreeMap/OpenMapTiles/OpenStreetMap provide geographic vectors. Mapzen Terrain Tiles from AWS supply Terrarium elevation to `color-relief` and `hillshade` layers. These produce coloured land and relief lighting at world/regional zoom, while the SDK atmospheric scattering shader supplies the globe rim. CSS supplies dark space behind the transparent canvas. No photographic Earth source remains.

The default `assets/map-style-night.json` uses rich blue/green world geography that gradually blends into dark slate streets, blue-grey buildings and teal parks. The natural day style remains a retained optional asset. At globe zoom, country/global labels are hidden while borders remain; local area labels return closer to the map. `src/sun.js` supplies real-time sunlight, globe night shading and locally directed building light independently of palette selection; automatic whole-style swapping is not implemented. `src/sky.js` preserves atmosphere/stars. The merge removes src/city.js and src/trees.js, including custom windows, lampposts, crosswalks, tree generation and tree WebGL rendering. These are runtime changes, not measured FPS claims. No photographic Earth source returns.

`assets/fonts/` contains official Allo 1.1.1 Regular, Medium and Semibold WOFF2 files plus the SIL OFL license. CSS defaults the interface to Medium. The map style declares `font-faces` for `Allo Medium` and applies that font to every text symbol layer. MapLibre 6.20's local font-face renderer loads the actual static Medium file; CSS alone cannot style vector-map labels. Latin range U+0000–024F uses Allo. Other scripts use OpenFreeMap Noto glyphs through a narrowly scoped Glyphs request transform. Do not redirect local font-file requests.

The map includes a `fill-extrusion` layer on real `building` vectors. At zoom 14–15, heights interpolate from flat to `render_height`/`height`, with a small 5m minimum/fallback when data is missing. `render_min_height` supplies bases. Faces use muted neutral grey and directional light against the dark map; known footprints/heights are preserved, but complete measured building coverage is not guaranteed. This is simple vector extrusion, not photogrammetry.

The globe stays north-up; street views retain manual camera controls. The SDK handles pan, rotation, touch pinch and two-finger pitch. Right-drag/Control-drag and Shift+arrows tilt/rotate; max pitch is 70°. Canvas rendering uses an antialiased 2×–3× pixel ratio for crisp text and geometry. Wheel input uses an explicit accumulated target because native SDK wheel handling caps large bursts. Delta modes are normalized, zoom deltas are bounded to 4.5 levels per event, and 150ms interruptible centre-anchored easing retains fine motion. Around-point easing is not supported by the SDK's globe camera. Reduced motion disables easing. Native pinch uses rate 1.3. `Home` frames Earth; `End` returns to Toronto.

Zoom range is 0.7–20, keeping the complete Earth readable rather than allowing a tiny distant globe. SDK globe latitude/zoom adjustments can affect reported values, so verify the actual geographic view. DOM `data-zoom`, `data-pitch`, `data-moving`, coordinates and state expose camera diagnostics for browser QA without global application objects.

Live services: `tiles.openfreemap.org` for vector metadata/tiles, glyphs and sprites; `s3.amazonaws.com/elevation-tiles-prod` for elevation. Both require Internet. Provider attribution starts collapsed behind the small info button, keeping credit text out of the internal design preview; tapping or keyboard-activating the button reveals the full credits. Source updates and resizing preserve that choice. Terrain source credits are also in `assets/terrain-attribution.html`. MapLibre and Allo licenses are packaged. There are no API keys or user media uploads. The optional live-generation stretch would add a server-side key in Vercel env only.

## UI scope and overlays

The bottom-centre My Map / Friends segmented control changes local session scope without recreating the map or moving the camera. My Map shows all 14 authentic memory fixtures, eight supplemental note/audio fixtures and new session additions as geographic tiles at all zooms, filtered by the active timeline date; no building-miniature/city-building stack layer is installed. Friends contains labelled people-location fixtures without real sharing or backend accounts; their avatar pins/clusters/sheets are hidden on My Map. A separate blue dot shows the selected synthetic history position in personal scope (latest in All); no device GPS is read. Creating a private memory is not a shared contribution. Future data integration must use intentional permissions. The accessible radio group uses roving focus with arrow, Home and End keys. The bottom-left profile trigger opens an upward-facing nonmodal popover with an internal view stack for photo, friends and account screens; it no longer links to the map. Creation uses a split surface with the map above; map input must remain available when it is part of location review.

`#map` and `#screen` expose `data-map-scope="personal|friends"`. A changed selection dispatches a bubbling `map-scope-change` event from `#map`, with `event.detail.scope` set to the selected value. Media layers (markers) read the initial attribute and subscribe to that event while retaining the existing controller.

Progressive bottom blur uses six stacked backdrop-filter layers with graduated masks. `src/status.css` supplies progressive top blur and a dark wash extending from the screen’s very top behind the status chrome; the matching bottom wash backs the timeline and control row. Both ignore pointer input; attribution stays above the bottom blur. Status text uses the system/SF stack at 17px/600 rather than Allo, within a simulated 59px status bar and 124×36px island. The selected segment, profile and add transitions respect reduced motion.

The circular bottom-right add entry uses the switcher’s glass material and shares the bottom row with the centred switcher and left profile trigger. Opening stops the active camera animation and lifts/scales the same map surface over a black lower pane. It does not create another map. The upper surface stays clear and undimmed throughout the chooser, editors and review; this supersedes the original dim/blur coupling. Pure-black corners and the subtle 10%-white lower border remain. Closing restores the full map surface and focus to the entry.

`src/creation.js` owns the lift and chooser/editor visibility; `src/memory-composer.js` owns the editor progression. Pointer capture and frame-coalesced updates keep the handle/card coupled during dragging; release snaps using position and recent velocity. Keep the 8px/4px/8px handle rhythm and 4px chooser row gaps. Option fade/desaturation can follow dismissal, but neither whole-map dimming nor blur should return. Preserve keyboard equivalents, Escape, focus entry/return and reduced-motion behavior. Location selection includes an interactive upper map; final review locks map panning until Back/Edit location. Hover styling is deliberately absent.

The app synchronizes map camera padding to the visible transformed surface, keeping the geographic centre beneath the draft white dot/place-name pill. Demo camera flights and cancellation restoration wait for split resizing to settle because MapLibre padding changes interrupt active camera animations. Back/dismissal invalidates pending previews; confirmed placements retain their final location when the map returns to full height.

The profile card retains the teammate’s photo, friends and account screens. Photo selection is an explicit local file picker; its preview and email/phone values last only for the session. Friend search/requests/management show honest empty states without an account service. Password submission validates and clears fields but does not change or store a password. The card no longer links to the map, and its former Private by default tag is removed. No hover effects are used. Profile view state, local Blob photo URL and in-memory contact values live in `src/app.js`; Back/Escape returns through the view stack and closing resets the main view.

## Creation stages and data boundaries

The user confirmed Photos, Note, Audio and Video. Type selection now enters an editor instead of ending at a chooser highlight. The existing app supplies its persistent map controller to creation/marker work; do not mount a second renderer or introduce another state framework.

`src/demo-library.js` supplies the creation library: 12 authentic team photos/two videos first, then 32 supplemental stock photos/three clips. Authentic media paths and place assignments come from `assets/memories/` and `CLAUDE.md`; Photon remains in `src/geocoder.js`, separate from the teammate’s `src/places.js` registry. Resolve available capture-date metadata automatically; if absent, use the current local day with `dateSource: 'upload-day'`. Keep the date editable without blocking Add. The fallback is an add/import-day value, not a verified historical capture date. Inspection found no retained EXIF date in the 12 authentic JPEGs and no explicit capture-date tag in the two MP4s, so these current files use the fallback. The JPEG metadata reader supports future files that retain EXIF. Existing valid stock dates remain illustrative with `dateSource: 'demo'`. Notes/audio created now may default to today. Stock entries retain illustrative `experienceDate` and `dateSource: 'demo'`, never claimed as EXIF. The supplemental stock package is approximately 8.7 MB; asset READMEs retain provenance.

All four media types follow media selection/creation → Location → Choose location → final review → Add memory. Photos/video propose their mapped or demo location; authentic dates resolve from available metadata or the local upload-day fallback, while stock dates remain illustrative. Note/audio dates initially use the current local date and remain editable. Empty notes cannot advance. Video trimming previews a start/end range over the original clip without re-encoding or exporting another file.

`src/geocoder.js` queries Photon’s public `https://photon.komoot.io/api` and `/reverse` endpoints. Forward queries wait approximately 700ms after input. Reverse lookup waits 650ms after movement settles and at least 1100ms between requests. Abort stale work, cache results and use an eight-second timeout. If lookup fails, retain a relevant vector-map label or “Map location” rather than fabricating a place. Photon/OpenStreetMap credit belongs with the existing map attribution. Queries and selected map coordinates leave the browser; media, notes and recordings do not. No device geolocation is used.

Location selection keeps the map interactive beneath a fixed white dot and white place-name pill with black text; the draft marker contains no image. Choose location freezes the selected point for final review. The final review map remains clear but panning is locked until Back/Edit location. Review shows the content, place and date picker. Store date-only `experienceDate` without a UTC conversion; a manual change sets `dateSource: 'user'`. `addedAt` is a separate ISO timestamp recorded only when Add succeeds, not an original capture date or upload timestamp.

`mountAudioRecorder(container, { onComplete })` requests `getUserMedia` only after Record. `MediaRecorder` captures a local Blob; Web Audio supplies actual amplitude history rendered as thick rounded red capsules, with a time ruler and fixed cursor. This is amplitude history, not pitch detection. Pause freezes active time/history; Stop finalizes the Blob and releases media tracks. The recorder then shows a settled preview with explicit playback, Discard to return to ready, and Continue to transfer the Blob into Location. Cancellation/unmount stops tracks, timers and audio resources. Unsupported APIs, denied access and missing devices have honest error states. Physical microphone capture must be verified separately from synthetic test streams.

## Media tiles and session placement

`createMediaTile` in `src/memory-layer.js` shares the chooser’s white frame, dark inner edge, shadow and tilt. A photo uses its actual local image; a note uses the entered text; audio uses the waveform treatment; video uses its poster and a play symbol. Decorative chooser artwork remains separate from memory data.

`createMemoryLayer({ getMapController, screen })` owns the white dot/place-name draft, geographic MapLibre markers and placement through `showDraft`, `clearDraft`, `place` and `destroy`. Drafts and saved tiles are separate presentations. Confirmed markers keep the content frame; a temporary tile follows a continuous approximately 1.5-second arc and settles with a spring. There is no spin or held pose. Keep map-owned longitude/latitude stable, handle interruptions cleanly and remove travel for reduced motion. The layer owns retained Blob URLs and revokes them on teardown.

The personal map seeds 14 authentic media items and eight clearly supplemental demo annotation records from createDemoAnnotations(). After resolving source dates, arrangeDemoMemories() from src/demo-trip-memories.js assigns all 22 initial records explicit fictional trip dates with dateSource: demo and a matching history demoTimestamp. It preserves sourceExperienceDate/sourceDateSource and original media provenance; the viewer says Demo date. Exact venues require matching history visits. City-only media retain approximate coordinates and must not claim a precise route visit. The gallery and subsequent creation retain metadata/upload-day date handling. The two WAV memos use a built-in synthetic system voice and start with “Sample voice memo”; assets/demo/audio/README.md records their source. Stock gallery photos/videos are not seeded. New additions remain in browser memory and disappear on reload. Overlapping visible tiles form tactile stacks. A stack tap pans/zooms to separate its members; coincident coordinates fan out at street zoom. Only a single tile opens detail. Grouping respects scope, date and creation interactivity. Full media management remains deferred.

The timeline spans the bottom immediately above the profile/switcher/add row. Actual major/minor marks morph in height, width and grey-to-gold colour as they cross the centre, with no overlay or hidden selected tick. A dated selection is a 36px gold tick with gold text; All is a 4px white dot with white text. Incremental virtualization retains visible mark identity and has no idle loop. Every day remains equally spaced, including zero-memory days. Pointer drag/wheel/keyboard/date picker navigate time; a pointer tap without dragging, End/Enter/Space/Escape or API reset returns to All. The separate reset button is removed.

Filter memory tiles by exact experienceDate; All has no filter. The history layer uses a movement-distance seek clock and one finite retargeted low-pass to update the blue dot and recent trail along cached road/great-circle geometry. Stationary dwell is compressed while seeking; the final state still matches the exact requested timestamp and location. Reduced motion or an immediate flag bypasses travel. onPosition supplies the presented timestamp and point, which drive both camera following and sunlight. App integration follows that same point using native center-only jumpTo with timelineFollow event data, retaining apparent magnification including globe latitude compensation. Manual map input interrupts following. Never use fitBounds/flyTo, frame a selected day by changing zoom, or queue camera work. All clears the trail and restores the latest demo position.

At globe zoom, sunlight uses the astronomical subsolar position for the timestamp currently presented by the moving historical dot, including time of day and season. It follows displayed time rather than an unsmoothed scrub target. Continuous traversal of 24 hours produces a full westward turn; noon-to-noon jumps return to nearly the same orientation. A bounded low-pass follows partial turns, compresses skipped revolutions on large/fast jumps and finishes without an idle loop. Forty-eight subtle twilight caps preserve overall darkness and remain clipped at the date line and poles. Reduced motion applies the selected position immediately; All restores actual current sunlight. The itinerary timestamps are fictional and do not establish authentic capture times.

Sunlight API: timelineSunPoint(date) returns subsolarPoint for the selected UTC epoch (date-only input means UTC noon). setTimelineTime(date, { animate }) keeps the existing API; null/invalid dates restore live light. Internal unwrapped phase follows -360° per day plus the solar correction. Fast jumps select the nearest revolution rather than queueing rotations. Retargeting is bounded to 180°/s and ends at the target. Night geometry updates at most 25fps; each of 48 caps has one-eighth of the original six-band optical depth, keeping cumulative darkness unchanged. Street zoom retains its previous no-source-work behavior and real local building light; stored timeline lighting appears when returning to globe zoom.

initMemoryViewer(container, { onOpen, onClose }) supplies show(memory, trigger), close({ restoreFocus }) and destroy(). Detail opens from individual geographic tiles after overlap stacks have separated, shows place/date and Demo provenance, and never autoplays. Scope/date changes and creation close it and stop media playback. The existing map stays mounted.

## Demo build integration

```js
import { createMemoryMap } from './map.js';
const controller = createMemoryMap(document.querySelector('#map'));
await controller.ready;
await controller.flyTo({ longitude: 2.1734, latitude: 41.3851, zoom: 13 });
// controller.map is the persistent SDK instance for GeoJSON sources/markers.
```

`src/app.js` already creates the instance. Active memory/timeline/flight-trail modules reuse that controller and must not create a second map. The retired building-marker module is not installed. `flyTo` validates finite coordinates, normalises longitudes, bounds zoom and duration, honours reduced motion and interrupts previous flights. Pitch and bearing follow zoom (`pitchForZoom`/`bearingForZoom` in `src/camera.js`, eased by `src/tilt.js`): flat to zoom 8, then up to a 40° pitch and 45° turn at zoom 18. Callers don't pass pitch; to opt out, pass `{ autoTilt: true }` as eventData. Planned controller additions: `fitPlaces(places)` (fit-bounds with UI padding) and `stop()`.

**Removed map decoration:** app startup no longer installs `src/markers.js`, so miniature DOM markers, city-building stacks and their `src/footprints.js` replacement are inactive. Retained source and render assets are legacy references. Seeded and new `src/memory-layer.js` photo/video/note/audio tiles remain active at all zooms. The merged build deletes src/city.js and src/trees.js and removes their custom street decoration. The retained AI miniature generation pipeline is offline tooling only and must never install startup markers. Base MapLibre 3D building extrusions remain.

**Synthetic travel history:** createDemoLocationHistory({ today }) returns startDate/endDate and ordered UTC-epoch samples. Each sample includes longitude, latitude, placeName, mode and demo: true. Mode describes movement arriving at that sample; repeated stay endpoints preserve overnight and daytime dwell. All 44 unique ground legs use cached Valhalla pedestrian/auto routes over OpenStreetMap. Walking/driving samples carry route geometry and routeSource: valhalla-openstreetmap; position advances by cumulative polyline distance, preserving road vertices in the trail. Public-place endpoints use short explicit access connectors where needed, with a maximum 69m offset in this cache; not every metre is independently road-validated. Cached duration estimates determine travel intervals, with stationary dwell filling the remaining scenario time. The browser reads local route data and never requests routing during playback. Flight legs use great-circle interpolation over 8, 9 and 14 hours. src/flight-trail.js renders raised ribbons and the travelling blue dot in the existing MapLibre WebGL context, without a plane icon or idle repaint loop. Globe-scale altitude is exaggerated for legibility and returns toward the base illustration when zooming in; it is not recorded flight telemetry. The trail keeps only the latest 72 hours and clears in All. Segment opacity decays with age as exp(-age/12h), while its distance gradient fades from a transparent tail to a brighter blue head. History exists on days without memories and never changes authentic media metadata. It ends at STC Waterloo today at 18:00 UTC, an illustrative scenario time, not a device fix. Early-year previews use the prior summer so the whole route fits. Real tracking, route inference and a separate plane-icon sequence are not implemented.

**Media:** static files only. `scripts/serve.mjs` serves `.webp`, `.mp4`, `.m4a`, `.mp3`, `.webm` and `.wav` (audio/wav), including byte ranges for explicit playback/seeking. Video uses `playsinline muted` with explicit controls and posters. Audio never autoplays. Limits and conversion commands are in CLAUDE.md §6–7.

The memory layer is separate from the map renderer. Its 14 authentic fixtures and eight supplemental demo note/audio records are restored on each load; newly created records are session-only and clear on reload. Old initial-prototype local-storage notes are not read or shown; existing storage was not erased. Authentic team photos/videos now precede supplemental stock in the library; authentic team annotations/audio can later replace the clearly marked fictional/synthetic samples. Experience dates remain distinct from addedAt; mixed media, sharing and map association requirements still apply to that integration.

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

Run syntax checks, camera/calendar/geo/fixture tests, SDK style validation and static build. Browser-check actual vector tiles, day and night globe styles, relief and atmosphere, star twinkle (and its absence under reduced motion), pan/rotation/tilt, building boxes, Allo glyph loading, both switcher scopes and keyboard selection, profile, Escape/Tab behaviour, top/bottom-blur gesture pass-through and attribution readability, add-tray continuous drag/expanded rows/velocity snapping/selection/dismissal, background inertness, modal focus return, handle keyboard controls, narrow viewport and map readiness/errors. Check that no building icons, city-building stacks or decorative trees load; authentic/new media tiles stay visible through zoom changes; base buildings remain while custom street decoration stays removed; and no tree-specific continuous repaint is installed. Check the bottom ruler and control row, actual tick morphing through half-drag/snap, stable visible DOM identity, pointer/wheel/keyboard/date-jump input, empty-memory days, exact-date visibility, white All dot, gold dated label, tap-to-All and absence of the reset button, continuous camera following at preserved apparent magnification, cached ground routes, history/trail updates, interruption and reduced motion; memory stack separation/same-coordinate fans, single-tile viewer playback/cleanup; friend marker entry/exit and horizontal groups; and the blue demo self dot. Check raised flight ribbons and their blue dot at globe scale; a separate plane-icon sequence remains deferred. Do not infer measured FPS gains from removal alone. Check browser console for resource/shader failures. The map must remain one mounted canvas through these interactions.

For creation, check chooser drag/snaps and keyboard dismissal; every photo/video selection and back path; clear upper map in every stage; Location search/reverse lookup and network failure; pan adjustment followed by a stable locked final-review map; Back/Edit location; editable experienceDate kept separate from addedAt; empty-note gating; video playback and valid trim ranges; audio idle/permission/record/pause/resume/stop/review/error/cancel states; stream cleanup; personal marker placement, all 14 authentic fixtures plus eight supplemental note/audio fixtures at expected coordinates, no seeded stock photos/videos, scope visibility and reload restoration versus new-addition reset; placement under camera interruption; reduced motion and a narrow viewport. Confirm focus entry/return and upper-map keyboard access. Check console/resource errors and local asset paths. Test microphone permission denial and physical capture separately from any synthetic automation stream. These are acceptance checks, not a claim that verification has already passed.

References: [Photon](https://photon.komoot.io/), [MapLibre installation](https://maplibre.org/maplibre-gl-js/docs/), [globe atmosphere](https://maplibre.org/maplibre-gl-js/docs/examples/display-a-globe-with-an-atmosphere/), [OpenFreeMap quick start](https://openfreemap.org/quick_start/), [Mapzen elevation data](https://registry.opendata.aws/terrain-tiles/), [Allo](https://allo.joshpuckett.me/).

Map labels use pale foregrounds with dark halos at every zoom; halo blur is zero. The dark palette does not invert labels when transitioning from globe to streets. Highway shields are removed and motorway/trunk strokes are narrower neutral context.

## Actual building meshes (latest, 2026-11-28)

`src/building-models.js` constructs fifteen original, material-merged sculptures. `npm run models` (`scripts/build-models.mjs`) exports GLB 2.0 assets and a manifest of bounds, triangles, sizes and provenance. Files are about 0.12–1.1 MB each and load individually. `scripts/vendor.mjs` copies pinned Three.js core and the required addons locally; the import map resolves addon dependencies. `npm run build` includes and checks all fifteen GLBs, not the obsolete flat-render drafts.

`src/building-viewer.js` is dynamically imported only when opening a place. It owns a single reused WebGL context, loads real mesh geometry with GLTFLoader, uses perspective OrbitControls and releases old meshes/materials on replacement/close. Frames run for entrance, interaction damping or explicitly enabled rotation and stop while hidden/closed. Reduced motion suppresses entrance travel and rotation. A ResizeObserver tracks the viewport; keyboard arrows, +/-, Home and Escape have equivalents to touch. Loading failures are visible and WebGL context loss is handled.

`src/place/place.js` connects matching geographic footprints, light place labels and photo/video memory tiles to the model view. The underlying map remains mounted and its original camera/padding are restored on close. The existing STC entry design is retained; other places use the real session collection, including an honest empty state. Direct review URL: `?screen=place&place=stc-waterloo` (any registry ID works). No backend, account, API key or runtime AI request is added. Model fidelity/provenance is in `assets/models/README.md`.

## Latest direction — models replace real map buildings (2026-11-28)

The user rejected the separate sculpture stage, building chooser, previous/next controls, studio plinths and imposed yellow/orange pastel treatment. Those viewer files and UI are removed. `src/building-layer.js` draws GLB geometry inside the existing MapLibre canvas, projection and depth buffer; no second canvas or orbit-gallery UI is mounted. A memory at a verified modeled place eases the native map camera toward that building and hides memory cards while focused. Back/Escape restores the previous map. Places without a verified model keep their normal memory viewer. Preserve the concurrent timeline/travel work.

Exact dimensions come from the SAME OpenFreeMap vector-tile source as the map: `assets/models/footprints.geojson`, including all matched source building parts and their individual render_height/render_min_height. `src/building-footprint-model.js` generates geometry in metres, retaining polygon components, holes, source orientation and heights. There is no display-size multiplier. Photo-informed facade relief extends only centimetres from the source mass. Tile features sometimes group many unrelated buildings: `src/building-context.js` removes only the replaced polygon components and preserves the remaining components in a matching gray context layer; never filter away a whole grouped feature without restoring its unrelated components.

`assets/models/references.json` records research for all 15 places. Thirteen have verified source geometry. Biidaasige's individual play structures and Palm Green lack a matched source building polygon; no exact-size model is claimed or mounted there. Photos guide color, signage, glazing and characteristic forms, not invented geographic measurements. Source heights themselves can be approximate or disagree with real-world reference heights; matching map data is not a claim of surveying accuracy. No photographs with faces were uploaded for generation or newly committed.

Lighting follows the map's light direction, with subdued exterior materials, varied emissive window panes, opaque mullions, low-level facade occlusion and stronger interior emission on the dark map. Windows are illustrative, not live occupancy data. Apple Maps research used the public Canadian Detailed City Experience examples: https://www.apple.com/ca/newsroom/2022/03/apple-maps-delivers-new-beautifully-detailed-experiences-to-explore-canadian-cities/ . No proprietary Apple production pipeline or models are claimed.

Rebuild with `npm run models`; refresh source geometry explicitly with `node scripts/cache-building-footprints.mjs`. Runtime loads the checked-in models and makes no model-generation, geocoding or measurement requests. The normal map still loads map tiles.

## Performance refinement (2026-11-28)

See [PERFORMANCE](PERFORMANCE.md) for rendering/input ownership, lazy building loading, editor teardown and the opt-in `?perf=1` cadence monitor. Normal app startup does not load that monitor.

## Reloadable onboarding (2026-11-28)

`src/onboarding.js` owns local sign-in steps and the visible/inert map boundary. `src/onboarding.css` frames the persistent map in an upper viewport while hiding its normal chrome. `src/onboarding-globe.js` receives the existing MapLibre controller; it creates no renderer/map/texture. It uses the actual night map, sky and sunlight, shared `createMediaTile()` photo frames, and `createLocationMarkerElement()` from Friends. The only temporary content is a set of fictional presentation people/locations and existing authentic photos at their assigned places. The shared provider-credit control moves outside the inert map during onboarding, then returns to its original parent.

On completion the presentation cancels its camera loop, removes its markers, restores the full viewport and original camera, and keeps the same map instance. Hidden tabs pause motion and reduced motion freezes the scene. `index.html` starts in `onboarding-active`; no storage, OAuth or email API is used. Initial intro copy is limited to the heading, two sign-in actions and Skip.

Verification of the corrected shared-map entrance: build passes and all 256 application tests pass via `node --test tests/*.test.js`. The broad `npm test` command also discovers unrelated copied tests under `work/integration/` and `work/verified-snapshot/`, where unfinished scratch sources fail; those copies were left alone. Browser checks verified the simplified intro, operable provider credits, shared Friends pins, Skip and email/code entry restoring the existing 22-memory map, one MapLibre canvas throughout, zero intro markers after completion, and no console warnings/errors.


Minimal-flow refinement: `onboarding.js` validates complete code input/paste automatically and cancels the short entry timer on Back, Skip or pagehide. Google enters the demo directly; the former account-choice, welcome and success actions were removed. `onboarding-globe.js` snapshots temporary saturated paint overrides after map readiness and restores them during teardown; a disposed scene cannot apply a late palette change. Buttons reuse `.glass` and the existing filled Back icon, with 64px sign-in actions and a 52px Back control. Browser checks cover simplified copy, incorrect code, automatic correct-code entry and direct Google entry, with no console warnings/errors.

Merged avatar compatibility: the shared marker helper accepts an avatar variant. Friends keeps its new stick-figure/profile-head body; onboarding retains its compact colored pin presentation. My Map's synthetic blue self-location dot and the Friends-only clustering remain unchanged.
