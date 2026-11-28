# Shared agent entry point

Read this file before working in this repository. This is a four-person Fall 2026 UW/UX × UW Blueprint Designathon project responding to **Rekindle**. The product is a personal spatial archive of lived experience. The map is the application.

## Read the source of truth

| File | Owns |
| --- | --- |
| [PRODUCT](docs/PRODUCT.md) | Purpose, audience hypothesis, objects, privacy, challenge fit |
| [DESIGN](docs/DESIGN.md) | Visual philosophy, materials, hierarchy, accessibility |
| [INTERACTIONS](docs/INTERACTIONS.md) | Map, memory, switcher, tray and daily timeline behaviour |
| [ENGINEERING](docs/ENGINEERING.md) | Current implementation, model, commands, boundaries, constraints |
| [SCOPE](docs/SCOPE.md) | Priorities, implemented versus mocked behaviour, demo |
| [DECISIONS](docs/DECISIONS.md) | Confirmed requirements, provisional choices, unresolved questions |

Read relevant documents and existing code before creating replacements. Before substantial visual or interaction changes, read [Family Values](https://benji.org/family-values). No wireframe image was available at initialization. The user later supplied a reference for the add tray: a dimmed, lifted app surface above a black chooser with colored icon pills. Treat it as the tray layout/motion reference, not a complete product wireframe.

## Non-negotiable product rules

- Preserve a persistent map, top-centre Your Map / Friends switcher, top-right profile, and contextual overlays. No bottom navigation, dashboard, feed, likes or follower metrics.
- Timeline mode is opt-in, with **individual days**, including empty days, moving beneath a fixed indicator. Exiting restores all dates. An annual/cumulative filter is not a substitute.
- Memories are expressive photo/text/audio artefacts. Zoom should eventually gather the same objects into tactile stacks, rather than replace everything with generic pins.
- Keep original experience dates separate from upload timestamps. A memory may have mixed media and belong to multiple maps.
- Memories are private by default. Sharing is intentional. No background tracking or live-location broadcasting.
- Prefer simplicity, fluid continuity and selective delight. Honour keyboard access and reduced motion.

## Collaboration and changes

- Respect others' work; inspect the current diff before editing. Keep changes scoped and avoid unrelated refactors or discarding changes.
- Reuse existing modules, styles and state patterns. Do not introduce competing component systems, frontend frameworks or state libraries.
- Keep reusable boundaries for map, memory, timeline and overlay work. Coordinate changes to shared architecture and document their rationale before treating them as accepted.
- Record significant choices in DECISIONS, label proposals and assumptions, and update relevant documents when behaviour changes. Do not silently settle open questions.
- Validate the flow you changed and report limitations honestly. Never call fixtures, local storage or a schematic map real collaboration or a production map service.
- Record AI-assisted contributions in SCOPE for presentation disclosure. Do not add unnecessary generated content to the product.

## Current task boundary

The latest user direction supersedes the initial screen study: **only the phone may appear on the page**. Focus on a real, beautiful worldwide map, a permanent top-centre **Your Map / Friends** segmented switcher and profile. The switcher replaces the dropdown; it does not expand. The latest addition is a bottom-centre glass plus pill and a black memory-type chooser that lifts the existing map UI inside the phone. Use filled MingCute icons and colored option pills. The handle continuously expands or dismisses the tray, coupling the map position, dim/blur and option fade/desaturation to the drag. Use tap, press and drag feedback; the user explicitly wants no hover styling. The user confirmed Photos, Note, Audio and Video as the four choices. This pass ends at choosing a type; individual creation states, uploads and saving remain deferred. The user is now designing the **place view** (STC first, previewed at `?screen=place`): a static dark sheet of dated text entries under the live tilted 3D map. Build screens only. Do not wire pin taps, page transitions or animation until asked, and keep this screen's top otherwise empty while the user designs its buttons; a top-left back link to the default map was requested. The user will supply the photo/annotation/audio detail designs next. No surrounding copy, sample memories, annotations, photos, bottom navigation or timeline UI. The teammate will supply authentic media later. Keep future product contracts documented, but do not reintroduce deferred UI without direction.

MapLibre GL JS renders one stylized cartographic globe and detailed map. OpenFreeMap supplies vector geography; Mapzen elevation drives colored relief and hillshade, with the atmospheric shader around Earth. No photographic/satellite layer or visual mode switch. Use dark mode throughout the UI and map. The globe has more color and gradually becomes muted charcoal at street zoom. Keep pale, crisp labels with dark halos at every zoom. Use Allo Medium for UI and map labels. Real building footprints/heights form simple 3D volumes; preserve tilt/rotation gestures. Preserve attribution, globe-to-street continuity, geographic camera APIs and the reserved design. The user specifically wants rounded liquid-glass-like controls; use dark translucent surfaces and restrained edge highlights. Use decorative progressive blur along the bottom and a mirrored 76px top blur beneath the fixed system status bar. Keep controls sharp and do not block map gestures or blur attribution. Simulated status chrome uses the system font; Allo remains the product/map typeface. Switching Your Map / Friends preserves the camera and mounted map; Friends is an empty foundation until authentic shared data exists. Do not invent people or shared content.

Leave the localhost preview running for the user to test unless they ask to stop it. The user has also authorized pushing completed revisions to the existing GitHub repository.

## SVSD device updates

When a chat changes the SVSD iPhone/iPad app, build the updated app and install it on both the connected iPhone and iPad. Launch it on each device and verify the installed build when possible. If either device is unavailable or installation fails, report exactly which device was not updated and why. Do not describe code or a simulator build as a device update. This repository currently contains a browser prototype, not the SVSD native app.
