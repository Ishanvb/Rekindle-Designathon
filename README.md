# Rekindle — spatial memory prototype

Every agent starts with [AGENTS.md](AGENTS.md). Product context, interaction contracts and open decisions live in [docs/](docs/PRODUCT.md). The build guide (stack, ownership, data model, miniature pipeline, media rules, demo checklist) is [CLAUDE.md](CLAUDE.md).

The page contains only an interactive phone: a real worldwide map (natural day globe and cartoon city at street zoom, dark night globe), My Map / Friends segmented switcher, dark glass profile, progressive top/bottom blur and a glass plus pill that opens a black memory-type chooser beneath the lifted map. **In progress:** a real trip (Toronto → Waterloo → Barcelona → New Delhi) shown as building miniatures with authentic memories, a detail tray, a daily timeline and city-to-city plane flights.

The plus opens Photos, Note, Audio and Video creation flows beneath a clear, undimmed map. Select a demo photo/video, write a note or record audio, review its location and add a framed media tile to the map. Additions are private and session-only; reloading clears them.

## Run

Node 22+:

```sh
npm ci
npm run dev
```

Open the printed localhost URL. Drag to pan/rotate, scroll or pinch to zoom, double-click to zoom in. With the map focused, use arrows/+/-; **Home** frames Earth and **End** returns to Toronto. Right-drag/Control-drag or two-finger vertical drag tilts into 3D; Shift+arrows also tilt/rotate. Escape dismisses the profile or add tray. The plus pill opens the chooser. Drag its handle up to expand or down to dismiss; the map and choices follow your movement. With the handle focused, Up expands and Down returns to standard height, then closes. Use the handle or Escape to dismiss. During location review, pan the upper map beneath the centre target to adjust placement. With the switcher focused, arrow keys select a map scope; Home selects My Map and End selects Friends. The map stays in place when switching. Internet is required for map tiles.

```sh
npm run check
npm test
npm run build
```

To preview the static STC place-view design, open `/?screen=place`. It is not yet linked from a map pin.

`dist/` is ready for a static host. The renderer/worker are copied from the pinned npm dependency during dev/build. No API key is required.

## Map and integration

MapLibre GL JS renders one stylized OpenFreeMap vector globe with atmospheric scattering and Mapzen relief lighting. Colour gradually desaturates into charcoal streets as you zoom in, with pale high-contrast labels throughout. Allo Medium is used in the interface and Latin map labels. Building footprints/heights form simple lit 3D volumes. This is Apple-inspired styling, not Apple MapKit. Attribution is available inside the map. See [asset provenance](assets/README.md).

Places, memories, miniatures, the timeline and flights are being added as separate modules that share the one map controller from `src/map.js` (see CLAUDE.md §3 and §7–9). Friends is an empty scope awaiting authentic shared content; accounts, sharing and persistence remain deferred. See [ENGINEERING](docs/ENGINEERING.md).
The add chooser offers the four confirmed memory types: Photos, Note, Audio and Video. Selecting one highlights it for the future creation flow; editors, capture, upload and saving remain deferred.

The creation prototype uses eight local demo photos and three playable video clips; [media credits](assets/demo/README.md) identify their sources. Their locations are approximate demo metadata, not extracted EXIF. Video trimming changes a preview range and does not re-encode a file. Audio requests the microphone only after an explicit Record action and provides pause/resume, stop and playback. No media is uploaded or read from a device photo library.

Confirmed additions appear as geographic tiles on My Map with a floating spin/drop transition. The map starts empty; Friends stays empty. Session markers and audio disappear on reload. Stacking, full memory details, date editing, timeline, authentication, sharing and persistent storage remain deferred. The existing camera controller still supports future geographic timeline movement. See [ENGINEERING](docs/ENGINEERING.md) for boundaries and verification steps.

The profile includes local photo selection, friend-search/request/list screens and email/phone/password forms. Friend screens remain empty; contact values and photo previews last only for the session. No account service is connected and passwords are not changed or saved.
