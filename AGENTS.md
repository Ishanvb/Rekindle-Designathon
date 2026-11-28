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

Read relevant documents and existing code before creating replacements. Before substantial visual or interaction changes, read [Family Values](https://benji.org/family-values). No wireframe image was available at initialization; the written structural description is the reference until the team supplies it.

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

The latest user direction supersedes the initial screen study: **only the phone may appear on the page**. Focus on a real, beautiful worldwide map, a permanent top-centre **Your Map / Friends** segmented switcher and profile. The switcher replaces the dropdown; it does not expand. No surrounding copy, sample memories, annotations, photos, bottom toolbar, creation or timeline UI for now. The teammate will supply authentic media later. Keep future product contracts documented, but do not reintroduce deferred UI without direction.

MapLibre GL JS renders one stylized cartographic globe and detailed map. OpenFreeMap supplies vector geography; Mapzen elevation drives colored relief and hillshade, with the atmospheric shader around Earth. No photographic/satellite layer or visual mode switch. Use dark mode throughout the UI and map. The globe has more color and gradually becomes muted charcoal at street zoom. Keep pale, crisp labels with dark halos at every zoom. Use Allo Medium for UI and map labels. Real building footprints/heights form simple 3D volumes; preserve tilt/rotation gestures. Preserve attribution, globe-to-street continuity, geographic camera APIs and the reserved design. The user specifically wants rounded liquid-glass-like controls; use dark translucent surfaces and restrained edge highlights. Add decorative progressive blur along the bottom without blocking map gestures or blurring attribution. Switching Your Map / Friends preserves the camera and mounted map; Friends is an empty foundation until authentic shared data exists. Do not invent people or shared content.

Leave the localhost preview running for the user to test unless they ask to stop it. The user has also authorized pushing completed revisions to the existing GitHub repository.

## SVSD device updates

When a chat changes the SVSD iPhone/iPad app, build the updated app and install it on both the connected iPhone and iPad. Launch it on each device and verify the installed build when possible. If either device is unavailable or installation fails, report exactly which device was not updated and why. Do not describe code or a simulator build as a device update. This repository currently contains a browser prototype, not the SVSD native app.
