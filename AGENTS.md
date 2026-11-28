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
| [CLAUDE.md](CLAUDE.md) | **Build guide**: stack, module ownership, data model, place↔photo mapping, legacy miniature pipeline, map/flight implementation, media rules, demo checklist. Wins on build questions; `docs/` win on product/interaction questions |

Read relevant documents and existing code before creating replacements. Before substantial visual or interaction changes, read [Family Values](https://benji.org/family-values). No wireframe image was available at initialization. The user later supplied a reference for the add tray: a dimmed, lifted app surface above a black chooser with colored icon pills. Treat it as the tray layout/motion reference, not a complete product wireframe.

## Non-negotiable product rules

- Preserve a persistent map, top-centre My Map / Friends switcher, top-right profile, and contextual overlays. No bottom navigation, dashboard, feed, likes or follower metrics.
- Timeline mode is opt-in, with **individual days**, including empty days, moving beneath a fixed indicator. Exiting restores all dates. An annual/cumulative filter is not a substitute.
- Memories are expressive photo/text/audio artefacts. Zoom should eventually gather the same objects into tactile stacks, rather than replace everything with generic pins.
- Keep original experience dates separate from upload timestamps. A memory may have mixed media and belong to multiple maps.
- Memories are private by default. Sharing is intentional. **Changed 2026-11-28 (see DECISIONS):** live location sharing with friends, Find My / Life360 style, is now in scope; it stays friend-only, never public, and each person can switch it off. Friends' locations are labelled demo data until a backend exists. **People-location UI belongs only in Friends:** hide all friend/self avatars, clusters, callouts and location sheets on My Map; returning to My Map closes any open location sheet.
- Prefer simplicity, fluid continuity and selective delight. Honour keyboard access and reduced motion.

## Collaboration and changes

- Respect others' work; inspect the current diff before editing. Keep changes scoped and avoid unrelated refactors or discarding changes.
- Reuse existing modules, styles and state patterns. Do not introduce competing component systems, frontend frameworks or state libraries.
- Keep reusable boundaries for map, memory, timeline and overlay work. Coordinate changes to shared architecture and document their rationale before treating them as accepted.
- Record significant choices in DECISIONS, label proposals and assumptions, and update relevant documents when behaviour changes. Do not silently settle open questions.
- Validate the flow you changed and report limitations honestly. Never call fixtures, local storage or a schematic map real collaboration or a production map service.
- Record AI-assisted contributions in SCOPE for presentation disclosure. Do not add unnecessary generated content to the product.

## Current task boundary

The page contains **only the phone**. Preserve the real worldwide map, permanent top-centre **My Map / Friends** segmented switcher, profile and bottom glass plus pill. The black add surface lifts the existing map into a rounded upper card. Keep the map clear and undimmed in the chooser, editors and review. Keep the rounded surface, pure-black corners, subtle 10%-white lower edge, continuous tray drag and option fade/desaturation. No hover styling.

The user is also designing the **place view** (code in `src/place/`): tapping the STC photo tile (or the real 3D STC building) on My Map opens a dark sheet of dated text entries under a tilted framing of the building, and a top-left Back button restores the map (`?screen=place` opens it directly). Tapping a row opens that entry's page: a framed photo, time, play control and annotation. The tile-to-sheet open/close motion (tile grows, sheet rises, camera eases together) and the tile-to-entry-photo expansion with blur-in were requested; add no other animation until asked, and keep the rest of this screen's top empty while the user designs its buttons. Audio is not attached yet.

Creation headers use a small centred title and a filled MingCute Back icon; no Cancel button. Gallery edges use solid-backed progressive blur/fades and clip scrolling thumbnails within the viewport. Video duration text sits over a local blurred corner, not a badge. Audio uses real microphone amplitude history, not pitch detection. Eshan’s authentic media now exists in `assets/memories/`, with its place mapping in `CLAUDE.md`; never relabel supplemental stock as his content.

All four media types follow **media selection/creation → Location → Choose location → final review → Add memory**. The gallery leads with 12 authentic team photos and two videos, followed by 32 supplemental stock photos and three stock clips. Resolve the date automatically from available capture metadata; if absent, use the current local upload/add day with `dateSource: 'upload-day'`. Keep it editable and do not block Add solely because capture metadata is missing. Stock locations/dates remain labelled demo metadata. Use `CLAUDE.md` for authentic place assignments; date metadata does not imply GPS extraction or device-library access. Location supports Photon search and map panning beneath a white dot with a white place-name pill; no photo tile appears as the draft marker. Final review shows the content, chosen place and editable experience date. Keep its map clear but lock panning so the chosen point stays stable; Back/Edit location reopens adjustment. Keep `addedAt` separate from `experienceDate`.

Note uses a simple writing field. Audio starts only after explicit microphone permission and shows real amplitude history as thick rounded red capsules with a time ruler, elapsed time and tactile pause/resume/stop controls. Audio stops into a settled recorded preview: the microphone is released immediately, playback is explicit, Discard returns to ready, and Continue sends the finished Blob to Location. Video trim previews a range without re-encoding. Confirmed memories remain framed, modestly tilted tiles; addition follows a continuous approximately 1.5-second arc with spring settling, without a spin or held pose. Honour reduced motion. Gallery clipping and solid-backed edge fades must keep thumbnails out of the header/actions. No hover styling.

My Map initially shows all 14 authentic team media items at their assigned coordinates, as geographic memory tiles. My Map is for memories and places, with no people-location overlays. Starting creation selects My Map and keeps those overlays hidden; the teammate’s labelled Find My-style fixture feature remains available in Friends. These private personal fixtures reload each time; supplemental stock is not seeded. Newly added memories, notes and recordings remain session-only and clear on reload. Photon receives typed place queries and selected map coordinates for search/reverse lookup, not media or note contents. Search is debounced about 700ms and reverse lookup is throttled after map movement. No accounts, sharing, background geolocation or device-library integration is added. Available file capture-date metadata may be read; missing historical dates are not invented. Preserve the shared white frame, thin dark inner edge and soft shadow for chooser/placed tiles, with filled MingCute icons for general actions. Map stacking, full memory detail, mixed-media creation, timeline and durable saving remain deferred. Building-miniature icons and their city-stack layer are removed; keep seeded and newly added media tiles visible at all zoom levels. No surrounding copy, bottom navigation or invented people.

Keep one persistent MapLibre globe and the merged team modules: `src/places.js` is the City/Place registry; `src/geocoder.js` is Photon search, never a replacement for that registry. Preserve automatic zoom tilt, sky, real-time sunlight, base 3D map buildings and static windows/lampposts/crosswalks. Do not load the building-miniature/city-stack layer, its footprint replacement, or any tree generation/WebGL/sway/repaint runtime. Retained source/assets are legacy references, not active features. Building detail, dated timeline and plane-flight modules remain planned, not verified current features.

**Map look (2026-11-28 decision):** two globes by time of day. **Day** = natural style (`assets/map-style.json`: green land, blue water in distinct mid-tones, black space with stars, blue atmospheric rim, white labels with dark halos). **Night** = Raghav's dark style (`assets/map-style-night.json`: navy/teal globe fading to charcoal streets, pale labels). Both show area names (countries, cities, neighbourhoods), not street names. At street zoom the day map becomes a minimal cartoon city (DECISIONS, "Cartoon city at street zoom"): pale blocks, blue-grey roads with yellow dashed centre lines and crosswalks, raised sidewalks, lampposts and plain 3D boxes with simple windows. No decorative trees or building icons are shown; actual map building geometry stays intact. Allo Medium for UI and map labels. Twinkling stars and an atmospheric glow surround the globe when zoomed out. Real-time sunlight/night shading is implemented; automatic whole-style switching between the day/night assets remains pending.

Creation and profile controls retain dark liquid-glass styling above either map palette. Keep the mirrored 76px top blur and progressive bottom blur; system chrome uses the system font, while Allo stays the product/map typeface. Do not reintroduce colored chooser pills, map dimming during editing, hover effects or the old chooser-only stopping point.

The profile card retains the teammate’s photo, friends and account screens. Photo selection is an explicit local file picker; its preview and email/phone values last only for the session. Friend search/requests/management show honest empty states without an account service. Password submission validates and clears fields but does not change or store a password. The card no longer links to the map, and its former Private by default tag is removed. No hover effects are used.

Leave the localhost preview running for the user to test unless they ask to stop it. The user has also authorized pushing completed revisions to the existing GitHub repository.

## SVSD device updates

When a chat changes the SVSD iPhone/iPad app, build the updated app and install it on both the connected iPhone and iPad. Launch it on each device and verify the installed build when possible. If either device is unavailable or installation fails, report exactly which device was not updated and why. Do not describe code or a simulator build as a device update. This repository currently contains a browser prototype, not the SVSD native app.
