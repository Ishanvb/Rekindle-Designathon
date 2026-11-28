# Rekindle — spatial memory prototype

Every agent starts with [AGENTS.md](AGENTS.md). Product context, interaction contracts and open decisions live in [docs/](docs/PRODUCT.md).

The page contains only an interactive phone: a real dark worldwide map, My Map / Friends segmented switcher, dark glass profile, progressive top/bottom blur and a glass plus pill. The plus opens Photos, Note, Audio and Video creation flows beneath a clear, undimmed map. Select a demo photo/video, write a note or record audio, choose its location, review its date and add a framed media tile to the map. Additions are private and session-only; reloading clears them.

## Run

Node 20+:

```sh
npm ci
npm run dev
```

Open the printed localhost URL. Drag to pan/rotate, scroll or pinch to zoom, double-click to zoom in. With the map focused, use arrows/+/-; **Home** frames Earth and **End** returns to Toronto. Right-drag/Control-drag or two-finger vertical drag tilts into 3D; Shift+arrows also tilt/rotate. Escape dismisses the profile or add tray. The plus pill opens the chooser. Drag its handle up to expand or down to dismiss; the map and choices follow your movement. With the handle focused, Up expands and Down returns to standard height, then closes. Use the handle or Escape to dismiss. In Location, search for a place or pan beneath the white dot. Choose location opens final review with an editable date; use Back/Edit location to move the map again. With the switcher focused, arrow keys select a map scope; Home selects My Map and End selects Friends. The map stays in place when switching. Internet is required for map tiles and place search.

```sh
npm run check
npm test
npm run build
```

`dist/` is ready for a static host. The renderer/worker are copied from the pinned npm dependency during dev/build. No API key is required.

## Map and integration

MapLibre GL JS renders one stylized OpenFreeMap vector globe with atmospheric scattering and Mapzen relief lighting. Colour gradually desaturates into charcoal streets as you zoom in, with pale high-contrast labels throughout. Allo Medium is used in the interface and Latin map labels. Building footprints/heights form simple lit 3D volumes. This is Apple-inspired styling, not Apple MapKit. Attribution is available inside the map. See [asset provenance](assets/README.md).

The creation prototype uses 32 local demo photos and three playable video clips; [media credits](assets/demo/README.md) identify their sources. Their locations and experience dates are editable demo metadata, not extracted EXIF. Photon place search sends the typed query or map coordinates to its public geocoder; media stays local. Video trimming changes a preview range and does not re-encode a file. Audio requests the microphone only after an explicit Record action and provides pause/resume, stop and playback. No media is uploaded or read from a device photo library.

Confirmed additions appear as geographic tiles on My Map with a continuous arc and spring-settle transition. The map starts empty; Friends stays empty. Session markers and audio disappear on reload. The experience date stays separate from the session’s addedAt timestamp. Stacking, full memory details, timeline, authentication, sharing and persistent storage remain deferred. The existing camera controller still supports future geographic timeline movement. See [ENGINEERING](docs/ENGINEERING.md) for boundaries and verification steps.

The profile includes local photo selection, friend-search/request/list screens and email/phone/password forms. Friend screens remain empty; contact values and photo previews last only for the session. No account service is connected and passwords are not changed or saved.
