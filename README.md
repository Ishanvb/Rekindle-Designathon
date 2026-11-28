# Rekindle — map foundation

Every agent starts with [AGENTS.md](AGENTS.md). Product context, interaction contracts and open decisions live in [docs/](docs/PRODUCT.md). The build guide (stack, ownership, data model, miniature pipeline, media rules, demo checklist) is [CLAUDE.md](CLAUDE.md).

The page contains only an interactive phone: a real worldwide map (natural day globe, dark night globe), Your Map / Friends segmented switcher, dark glass profile and progressive bottom blur. **In progress:** a real trip (Toronto → Waterloo → Barcelona → New Delhi) shown as AI-rendered building miniatures with authentic memories, a detail tray, a daily timeline and city-to-city plane flights.

## Run

Node 22+:

```sh
npm ci
npm run dev
```

Open the printed localhost URL. Drag to pan/rotate, scroll or pinch to zoom, double-click to zoom in. With the map focused, use arrows/+/-; **Home** frames Earth and **End** returns to Toronto. Right-drag/Control-drag or two-finger vertical drag tilts into 3D; Shift+arrows also tilt/rotate. Escape dismisses the profile panel. With the switcher focused, arrow keys select a map scope; Home selects Your Map and End selects Friends. The map stays in place when switching. Internet is required for map tiles.

```sh
npm run check
npm test
npm run build
```

`dist/` is ready for a static host. The renderer/worker are copied from the pinned npm dependency during dev/build. No API key is required.

## Map and integration

MapLibre GL JS renders one stylized OpenFreeMap vector globe with atmospheric scattering and Mapzen relief lighting. Colour gradually desaturates into charcoal streets as you zoom in, with pale high-contrast labels throughout. Allo Medium is used in the interface and Latin map labels. Building footprints/heights form simple lit 3D volumes. This is Apple-inspired styling, not Apple MapKit. Attribution is available inside the map. See [asset provenance](assets/README.md).

Places, memories, miniatures, the timeline and flights are being added as separate modules that share the one map controller from `src/map.js` (see CLAUDE.md §3 and §7–9). Friends is an empty scope awaiting authentic shared content; accounts, sharing and persistence remain deferred. See [ENGINEERING](docs/ENGINEERING.md).
