# Lifeline — spatial memory prototype

Every agent starts with [AGENTS.md](AGENTS.md). Product context, interaction contracts and open decisions live in [docs/](docs/PRODUCT.md). The build guide (stack, ownership, data model, legacy miniature pipeline, media rules, demo checklist) is [CLAUDE.md](CLAUDE.md).

The page contains only an interactive phone: a real worldwide map with a natural globe, geographic photo memories, street-city detail and real-time sunlight, My Map / Friends segmented switcher, dark glass profile, progressive top/bottom blur and a glass plus pill. The plus opens Photos, Note, Audio and Video creation flows beneath a clear, undimmed map. Select a demo photo/video, write a note or record audio, choose its location, review its date and add a framed media tile to the map. My Map initially shows all 14 authentic team media items; new additions are private and session-only. Reload restores those fixtures and clears new additions.

## Run

Node 22+:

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

To preview the static STC place-view design, open `/?screen=place`. It is not yet linked from a map pin.

`dist/` is ready for a static host. The renderer/worker are copied from the pinned npm dependency during dev/build. No API key is required.

## Vercel

The Vercel project is **lifeline** in **varkseds-projects**. `vercel.json` configures a frontend-only deployment: `npm ci`, `npm run build`, then serve `dist/`. Use Node 22 or newer. There are no server functions, database, backend connection or required environment variables. Map tiles and place search use the existing public providers directly from the browser. Memories created during a demo remain session-only.

GitHub integration must be installed separately to enable automatic deployments on push. A production deployment can also be created from an explicit GitHub commit through the authenticated Vercel API.

## Map and integration

MapLibre GL JS keeps one geographic globe/city canvas. The merged team work adds a natural green/blue globe, real-time sunlight/night shading, twinkling stars, a cartoon street city with base 3D buildings, static windows/lampposts/crosswalks and zoom-linked tilt. Building icons/city-building stacks and decorative trees are removed. Authentic photo/video memory tiles remain visible at every zoom. The separate dark night style remains available; do not confuse sunlight shading with automatic whole-style switching. Allo labels and provider attribution remain. This is custom OpenFreeMap styling, not Apple MapKit. See [asset provenance](assets/README.md).

The creation gallery leads with 12 authentic team photos and two videos from `assets/memories/`, using the place mapping in [CLAUDE.md](CLAUDE.md), followed by 32 supplemental stock photos and three clips. Dates use available capture metadata, otherwise the current local upload/add day (`dateSource: 'upload-day'`); all remain editable without a missing-date gate. Stock dates/locations remain explicitly demo metadata. Place coordinates still come from the team mapping, not automatic GPS extraction. Select/create media → search or adjust Location → Choose location → review the content/place/date → Add. Final review locks map panning until Back/Edit location.

Photon search uses `src/geocoder.js` and sends queries/map coordinates to its public service; `src/places.js` remains the teammate’s place registry. Media stays local. Video trimming previews a range without re-encoding. Audio records only after explicit microphone permission and provides pause/resume, stop and playback. Confirmed additions become private session tiles with a continuous arc/spring transition; their experience dates stay separate from `addedAt`. Reload clears new session additions and restores the 14 authentic media fixtures at their geographic positions; no supplemental stock is preloaded on the map. Friends stays empty. Building detail, dated timeline and plane flights are planned; authentication, sharing and durable storage remain absent. See [ENGINEERING](docs/ENGINEERING.md).

The profile includes local photo selection, friend-search/request/list screens and email/phone/password forms. Friend screens remain empty; contact values and photo previews last only for the session. No account service is connected and passwords are not changed or saved.
