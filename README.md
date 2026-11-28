# Rekindle — map foundation

Every agent starts with [AGENTS.md](AGENTS.md). Product context, interaction contracts and open decisions live in [docs/](docs/PRODUCT.md).

The page contains only an interactive phone: a real dark worldwide map, Your Map / Friends segmented switcher, dark glass profile, progressive top/bottom blur and a glass plus pill. The plus opens a black memory-type chooser beneath the lifted map. No sample memories are displayed.

## Run

Node 20+:

```sh
npm ci
npm run dev
```

Open the printed localhost URL. Drag to pan/rotate, scroll or pinch to zoom, double-click to zoom in. With the map focused, use arrows/+/-; **Home** frames Earth and **End** returns to Toronto. Right-drag/Control-drag or two-finger vertical drag tilts into 3D; Shift+arrows also tilt/rotate. Escape dismisses the profile or add tray. The plus pill opens the chooser. Drag its handle up to expand or down to dismiss; the map and choices follow your movement. With the handle focused, Up expands and Down returns to standard height, then closes. Tap the handle or raised map to close it. With the switcher focused, arrow keys select a map scope; Home selects Your Map and End selects Friends. The map stays in place when switching. Internet is required for map tiles.

```sh
npm run check
npm test
npm run build
```

To preview the static STC place-view design, open `/?screen=place`. It is not yet linked from a map pin.

`dist/` is ready for a static host. The renderer/worker are copied from the pinned npm dependency during dev/build. No API key is required.

## Map and integration

MapLibre GL JS renders one stylized OpenFreeMap vector globe with atmospheric scattering and Mapzen relief lighting. Colour gradually desaturates into charcoal streets as you zoom in, with pale high-contrast labels throughout. Allo Medium is used in the interface and Latin map labels. Building footprints/heights form simple lit 3D volumes. This is Apple-inspired styling, not Apple MapKit. Attribution is available inside the map. See [asset provenance](assets/README.md).

The teammate can add authentic photos, annotations, audio and video later, using geographical coordinates on the persistent map. The camera controller in `src/map.js` exposes `flyTo` for future day-by-day, intercontinental timeline navigation. The add chooser offers the four confirmed memory types: Photos, Note, Audio and Video. Selecting one highlights it for the future creation flow; editors, capture, upload, saving, memory detail and timeline UI remain deferred. Friends is an empty scope awaiting authentic shared content; accounts, sharing and persistence remain deferred. See [ENGINEERING](docs/ENGINEERING.md).
