# Rekindle — map foundation

Every agent starts with [AGENTS.md](AGENTS.md). Product context, interaction contracts and open decisions live in [docs/](docs/PRODUCT.md).

The page contains only an interactive phone: a real worldwide map, expanding glass map selector and profile. No sample memories or bottom product controls.

## Run

Node 20+:

```sh
npm ci
npm run dev
```

Open the printed localhost URL. Drag to pan/rotate, scroll or pinch to zoom, double-click to zoom in. With the map focused, use arrows/+/-; **Home** frames Earth and **End** returns to Toronto. Right-drag/Control-drag or two-finger vertical drag tilts into 3D; Shift+arrows also tilt/rotate. Escape dismisses open glass panels. Internet is required for map tiles.

```sh
npm run check
npm test
npm run build
```

`dist/` is ready for a static host. The renderer/worker are copied from the pinned npm dependency during dev/build. No API key is required.

## Map and integration

MapLibre GL JS renders one stylized OpenFreeMap vector globe with atmospheric scattering and Mapzen relief lighting. Colour gradually desaturates into grey streets as you zoom in. Allo Medium is used in the interface and Latin map labels. Building footprints/heights form simple lit 3D volumes. This is Apple-inspired styling, not Apple MapKit. Attribution is available inside the map. See [asset provenance](assets/README.md).

The teammate can add authentic photos, annotations, audio and video later, using geographical coordinates on the persistent map. The camera controller in `src/map.js` exposes `flyTo` for future day-by-day, intercontinental timeline navigation. No memory or timeline UI is currently mounted; accounts, sharing and persistence remain deferred. See [ENGINEERING](docs/ENGINEERING.md).
