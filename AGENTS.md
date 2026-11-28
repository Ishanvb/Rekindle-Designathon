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

The page contains **only the phone**. Preserve the real worldwide dark map, permanent top-centre **My Map / Friends** segmented switcher, profile and bottom glass plus pill. The black add surface lifts the existing map into a rounded upper card. Keep the map clear and undimmed in the chooser, editors and review. Keep the rounded surface, pure-black corners, subtle 10%-white lower edge, continuous tray drag and option fade/desaturation. No hover styling.

Creation headers use a small centred title and a filled MingCute Back icon; no Cancel button. Gallery edges use solid-backed progressive blur/fades and clip scrolling thumbnails within the viewport. Video duration text sits over a local blurred corner, not a badge. Audio uses real microphone amplitude history, not pitch detection. Eshan’s authentic life-media replacement remains explicitly deferred until its source is supplied; never relabel stock as his content.

All four media types follow **media selection/creation → Location → Choose location → final review → Add memory**. Photos and Video use the local library of 32 stock photos and three clips; Eshan’s authentic-media import remains explicitly deferred. Library locations and `experienceDate` values are illustrative (`locationSource`/`dateSource: 'demo'`), not EXIF. Location supports Photon search and map panning beneath a white dot with a white place-name pill; no photo tile appears as the draft marker. Final review shows the content, chosen place and editable experience date. Keep its map clear but lock panning so the chosen point stays stable; Back/Edit location reopens adjustment. Keep `addedAt` separate from `experienceDate`.

Note uses a simple writing field. Audio starts only after explicit microphone permission and shows real amplitude history as thick rounded red capsules with a time ruler, elapsed time and tactile pause/resume/stop controls. Video trim previews a range without re-encoding. Confirmed memories remain framed, modestly tilted tiles; addition follows a continuous approximately 1.5-second arc with spring settling, without a spin or held pose. Honour reduced motion. Gallery clipping and solid-backed edge fades must keep thumbnails out of the header/actions. No hover styling.

Media, notes, recordings and additions remain local/session-only; reload clears them. Photon receives typed place queries and selected map coordinates for search/reverse lookup, not media or note contents. Search is debounced about 700ms and reverse lookup is throttled after map movement. No accounts, sharing, background geolocation, EXIF extraction or device-library integration is added. Preserve the shared white frame, thin dark inner edge and soft shadow for chooser/placed tiles, with filled MingCute icons for general actions. Map stacking, full memory detail, mixed-media creation, timeline and durable saving remain deferred. No seeded map memories, surrounding copy, bottom navigation or invented people.

MapLibre GL JS renders one stylized cartographic globe and detailed map. OpenFreeMap supplies vector geography; Mapzen elevation drives colored relief and hillshade, with the atmospheric shader around Earth. No photographic/satellite layer or visual mode switch. Use dark mode throughout the UI and map. The globe has more color and gradually becomes muted charcoal at street zoom. Keep pale, crisp labels with dark halos at every zoom. Use Allo Medium for UI and map labels. Real building footprints/heights form simple 3D volumes; preserve tilt/rotation gestures. Preserve attribution, globe-to-street continuity, geographic camera APIs and the reserved design. The user specifically wants rounded liquid-glass-like controls; use dark translucent surfaces and restrained edge highlights. Use decorative progressive blur along the bottom and a mirrored 76px top blur beneath the fixed system status bar. Keep controls sharp and do not block map gestures or blur attribution. Simulated status chrome uses the system font; Allo remains the product/map typeface. Switching My Map / Friends preserves the camera and mounted map; Friends is an empty foundation until authentic shared data exists. Do not invent people or shared content.

The profile card retains the teammate’s photo, friends and account screens. Photo selection is an explicit local file picker; its preview and email/phone values last only for the session. Friend search/requests/management show honest empty states without an account service. Password submission validates and clears fields but does not change or store a password. The card no longer links to the map, and its former Private by default tag is removed. No hover effects are used.

Leave the localhost preview running for the user to test unless they ask to stop it. The user has also authorized pushing completed revisions to the existing GitHub repository.

## SVSD device updates

When a chat changes the SVSD iPhone/iPad app, build the updated app and install it on both the connected iPhone and iPad. Launch it on each device and verify the installed build when possible. If either device is unavailable or installation fails, report exactly which device was not updated and why. Do not describe code or a simulator build as a device update. This repository currently contains a browser prototype, not the SVSD native app.
