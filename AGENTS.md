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

The page contains **only the phone**. Preserve the real worldwide map, permanent top-centre **My Map / Friends** segmented switcher, profile and bottom glass plus pill. The black add surface lifts the existing map into a rounded upper card. Keep the map clear and undimmed in the chooser, editors and review. The latest submission animation alone may briefly darken the background while its tile rises toward the viewer, turns and drops into place. Keep the rounded surface, pure-black corners, subtle 10%-white lower edge, continuous tray drag and option fade/desaturation. No hover styling.

The user is also designing the **place view** (code in `src/place/`): tapping the STC miniature on the map opens a dark sheet of dated text entries under a tilted framing of the building, and a top-left Back button restores the map (`?screen=place` opens it directly). Tapping a row opens that entry's page: a framed photo, time, play control and annotation. Do not add animation until asked, and keep the rest of this screen's top empty while the user designs its buttons. Audio is not attached yet.

Creation headers use a small centred title and a filled MingCute Back icon; no Cancel button. Gallery edges use progressive blur/fades while scrolling, without rounding/clipping the whole viewport. Video duration text sits over a local blurred corner, not a badge. Audio uses smoothed real microphone energy as a red history moving left beneath a fixed centre cursor; the unrecorded right side stays grey. Do not call this pitch detection. Submission takes about 2.7 seconds with a large central tile, temporary dimming and restrained landing particles; reduced motion omits these effects. The user now wants Eshan’s authentic life media to replace stock. The source has not been found in accessible Markdown or the repository; keep that requirement explicit and never relabel stock as his content.

Photos and Video open local demo grids, selection and review. Photos use approximate demo location metadata; video adds a preview trim range, not an encoded export. Note opens a simple writing field. Audio uses explicit microphone permission and real recording with a large waveform, elapsed time, pause/resume and stop; never substitute a fake recording. Review keeps the upper map available, with location adjustment by panning beneath a fixed centre target before adding. Add creates a private, session-only map artefact, using the shared white-framed, slightly tilted media tile and a floating 3D spin/drop animation; honour reduced motion. Reload clears these additions. Media stays local, with no backend uploads, EXIF extraction, device-library access, accounts or actual sharing. The demo assets are user-authorized examples, not authentic team memories; all sample coordinates must remain identified as demo data. Friends stays empty.

Reuse the custom rounded-square tiles for chooser icons and added map content. Photos show imagery; notes resemble cropped writing; audio shows a waveform; video has a play symbol. Keep the white frame, thin dark inner edge, soft shadow and modest tilt. Filled MingCute icons remain for general actions. Map stacking, full memory detail, original-date editing, timeline, backend persistence and collaboration remain deferred. No preloaded session memory tiles (the demo build's place miniatures are the open exception; see DECISIONS), surrounding copy, bottom navigation or invented people. Keep future product contracts documented without displaying deferred UI.

Keep everything the foundation established: only the phone on the page; one persistent MapLibre globe; a permanent top-centre **My Map / Friends** segmented switcher (replaces the dropdown; it does not expand) and profile in dark glass; decorative progressive bottom blur; attribution; geographic camera APIs. Still out: bottom navigation, fake friend/group content, stock or invented memories, creation UI (unless the team asks), feeds and metrics.

**Map look (2026-11-28 decision):** two globes by time of day. **Day** = natural style (`assets/map-style.json`: green land, blue water in distinct mid-tones, black space with stars, blue atmospheric rim, white labels with dark halos). **Night** = Raghav's dark style (`assets/map-style-night.json`: navy/teal globe fading to charcoal streets, pale labels). Both show area names (countries, cities, neighbourhoods), not street names. At street zoom the day map becomes a minimal cartoon city (DECISIONS, "Cartoon city at street zoom"): pale blocks, blue-grey roads with yellow dashed centre lines and crosswalks, raised sidewalks, lampposts, round swaying trees, and plain 3D boxes, some with simple windows. Visited places replace their box with their miniature, larger and stronger when zoomed out. Allo Medium for UI and map labels. Twinkling stars and an atmospheric glow surround the globe when zoomed out.

**Add entry and chooser (teammates, 2026-11-28):** a bottom-centre glass plus pill opens a black memory-type chooser that lifts the existing map UI inside the phone. Use filled MingCute icons and colored option pills. The handle continuously expands or dismisses the tray, coupling the map position, dim/blur and option fade/desaturation to the drag. Use tap, press and drag feedback; the user explicitly wants no hover styling. The user confirmed Photos, Note, Audio and Video as the four choices; individual creation editors, uploads and saving remain deferred. Controls are rounded, subtle liquid glass. A mirrored 76px progressive top blur sits beneath the fixed system status bar, whose simulated chrome uses the system font (Allo stays the product/map typeface).

The profile card retains the teammate’s photo, friends and account screens. Photo selection is an explicit local file picker; its preview and email/phone values last only for the session. Friend search/requests/management show honest empty states without an account service. Password submission validates and clears fields but does not change or store a password. The card no longer links to the map, and its former Private by default tag is removed. No hover effects are used.

Leave the localhost preview running for the user to test unless they ask to stop it. The user has also authorized pushing completed revisions to the existing GitHub repository.

## SVSD device updates

When a chat changes the SVSD iPhone/iPad app, build the updated app and install it on both the connected iPhone and iPad. Launch it on each device and verify the installed build when possible. If either device is unavailable or installation fails, report exactly which device was not updated and why. Do not describe code or a simulator build as a device update. This repository currently contains a browser prototype, not the SVSD native app.
