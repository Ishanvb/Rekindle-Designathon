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
| [CLAUDE.md](CLAUDE.md) | **Build guide**: stack, module ownership, data model, place↔photo mapping, miniature pipeline, map/flight implementation, media rules, demo checklist. Wins on build questions; `docs/` win on product/interaction questions |

Read relevant documents and existing code before creating replacements. Before substantial visual or interaction changes, read [Family Values](https://benji.org/family-values). No wireframe image was available at initialization. The user later supplied a reference for the add tray: a dimmed, lifted app surface above a black chooser with colored icon pills. Treat it as the tray layout/motion reference, not a complete product wireframe.

## Non-negotiable product rules

- Preserve a persistent map, top-centre My Map / Friends switcher, top-right profile, and contextual overlays. No bottom navigation, dashboard, feed, likes or follower metrics.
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

**Demo build (2026-11-28, superseding the earlier "map foundation only" boundary):** populate the existing globe with one real person's recent trip (Toronto → Waterloo → Barcelona → New Delhi) using authentic team media. Add AI-made architectural miniatures for each place, with their memories stacked behind them; city stacks at globe zoom; a building detail tray; the opt-in daily timeline; and a plane flight along a great-circle arc when the selected day changes city. Build specifics, file ownership and the place↔photo table live in [CLAUDE.md](CLAUDE.md). The rationale is in DECISIONS ("Demo build").

Keep everything the foundation established: only the phone on the page; one persistent MapLibre globe; a permanent top-centre **My Map / Friends** segmented switcher (replaces the dropdown; it does not expand) and profile in dark glass; decorative progressive bottom blur; attribution; geographic camera APIs. Still out: bottom navigation, fake friend/group content, stock or invented memories, creation UI (unless the team asks), feeds and metrics.

**Map look (2026-11-28 decision):** two globes by time of day. **Day** = natural style (`assets/map-style.json`: green land, blue water in distinct mid-tones, black space with stars, blue atmospheric rim, white labels with dark halos). **Night** = Raghav's dark style (`assets/map-style-night.json`: navy/teal globe fading to charcoal streets, pale labels). Both show area names (countries, cities, neighbourhoods), not street names. At street zoom the day map becomes a minimal cartoon city (DECISIONS, "Cartoon city at street zoom"): pale blocks, blue-grey roads with yellow dashed centre lines and crosswalks, raised sidewalks, lampposts, round swaying trees, and plain 3D boxes, some with simple windows. Visited places replace their box with their miniature, larger and stronger when zoomed out. Allo Medium for UI and map labels. Twinkling stars and an atmospheric glow surround the globe when zoomed out.

**Add entry and chooser (teammates, 2026-11-28):** a bottom-centre glass plus pill opens a black memory-type chooser that lifts the existing map UI inside the phone. Use filled MingCute icons and colored option pills. The handle continuously expands or dismisses the tray, coupling the map position, dim/blur and option fade/desaturation to the drag. Use tap, press and drag feedback; the user explicitly wants no hover styling. The user confirmed Photos, Note, Audio and Video as the four choices; individual creation editors, uploads and saving remain deferred. Controls are rounded, subtle liquid glass. A mirrored 76px progressive top blur sits beneath the fixed system status bar, whose simulated chrome uses the system font (Allo stays the product/map typeface).

Leave the localhost preview running for the user to test unless they ask to stop it. The user has also authorized pushing completed revisions to the existing GitHub repository.

## SVSD device updates

When a chat changes the SVSD iPhone/iPad app, build the updated app and install it on both the connected iPhone and iPad. Launch it on each device and verify the installed build when possible. If either device is unavailable or installation fails, report exactly which device was not updated and why. Do not describe code or a simulator build as a device update. This repository currently contains a browser prototype, not the SVSD native app.
