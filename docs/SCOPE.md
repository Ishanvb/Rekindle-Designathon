# Scope and demonstration

## Priority order from the brief

| Priority | Intended capability |
| --- | --- |
| P0 — Essential | Interactive full-screen map; minimal controls; personal data; photographic memories; annotations; contextual detail; creation; zoom grouping; daily timeline; geographical camera movement through time; map switching; mobile/desktop usability |
| P1 — Important | Voice recording/playback; group maps; cross-device contributions; refined stacks; dynamic trays; privacy/sharing controls; persisted creation |
| P2 — Secondary | Friends/invitations; individual friend maps; video; profile customization; comprehensive settings; advanced import/search; overlapping personal maps |

This is the overall product backlog, not a claim that every P0 is finished in the first shell. Quality of the defining map/memory/zoom/timeline experience takes priority over feature count.

## Current task — four media creation flows

**Latest refinement:** expand the stock library to 32 distinct photos and three videos. Route all types through Location search/map adjustment, Choose location, and a final content/place/date review before Add. Final review keeps the map clear but locks panning until Back/Edit location. Use a white dot/place-name pill for the draft; confirmed memories remain framed content tiles. Replace the previous spin/held pose with a continuous approximately 1.5-second arc and spring settling. Audio uses thick rounded red amplitude-history capsules, a time ruler and tactile controls. Solid-backed gallery fades and clipping keep thumbnails within the scrolling area.

Eshan’s authentic media remains explicitly deferred until he provides a working source. The stock library is temporary and identified as stock. Its coordinates and experience dates are demo metadata, not extracted EXIF; dates can be corrected in final review. `addedAt` stays separate from the experience date. Video trim remains a preview range, not an encoded export.

Preserve the phone-only dark map, My Map / Friends switcher, teammate profile screens, progressive blur, no-hover rule and continuous tray interaction. The map starts empty; confirmed additions and recordings are private/session-only and disappear on reload. Friends remains empty. Photon receives place-search queries and selected map coordinates; no media or note contents are uploaded. There is no background/device geolocation, authentication, durable storage, actual sharing or native app installation.

**Deferred:** stacking/clustering, full memory details/management, mixed-media creation, authentic team-library import, timeline, durable saving and collaboration. The map is not Apple MapKit; building height/coverage depends on source data. Profile photo/contact values remain session-only; password forms do not change or store a password.

**Verification status:** previous passes checked the earlier creation/profile flows, map continuity, media playback, lifecycle cleanup and synthetic recording-to-playback. Physical microphone capture and profile account-form changes remain unverified. Those results do not verify the new Location/date sequence, expanded scrolling, waveform refinement or arc animation; run the updated acceptance checks before reporting this revision complete. Asset checks confirm 32 distinct photo files, valid paths and explicitly labelled sample dates.

## Exploration backlog

Refine the current editor progression with user review, then explore multi-person stacks, accessible memory details, accelerated timeline navigation, nearby-date context, exact zoom thresholds, multi-location day traversal and optional chronological connections. These future ideas must not be presented as implemented features or tracked routes.

## Out of scope

Social feeds, recommendation algorithms, likes/follower counts, public location broadcasting, continuous background GPS, production-scale social infrastructure and unnecessary AI-generated content. Do not add these to make the prototype appear fuller.

## Four-minute demo

The eventual presentation should open a populated personal map, zoom into/out of tactile stacks, inspect a meaningful memory, activate the daily timeline and retrace several days/places, exit to all memories, switch to a group and create a memory. Demonstrate a separate-device contribution only if actually implemented. Prefer authentic team memories and recordings, with consent, when replacing fixtures.

For this pass, demonstrate the real map and globe, open the chooser, select a demo photo, search/adjust its location, review its date and add its tile. Show note writing, video playback/trim preview, and explicit audio recording only when microphone access is available and verified. Demonstrate back/dismissal and keyboard paths as well as the placement motion. State that library coordinates and dates are demo metadata and that added memories are session-only. Do not present this as EXIF import, backend saving, sharing, a device installation or an implemented timeline.

## AI-use disclosure log

| Date | Contribution | Disclosure |
| --- | --- | --- |
| 2026-11-28 | Codex organized the supplied product brief into shared docs and authored the initial HTML/CSS/JS phone prototype, schematic map and validation tooling | AI-assisted documentation, code and interface drafting; human team review pending. Demo photographs are stock images, not AI-generated or authentic team memories. |
| 2026-11-28 | Codex revised the shell to phone-only, integrated MapLibre/OpenFreeMap/NASA GIBS, styled the globe/street transition and glass popovers, and updated shared documentation | AI-assisted code/style/documentation. Earth imagery comes from NASA; geographical data comes from OpenStreetMap/OpenMapTiles/OpenFreeMap. |
| 2026-11-28 | User refined direction with Apple Maps reference, Allo typeface and 3D building request; Codex removed photographic globe, implemented continuous vector palette, relief lighting, Allo labels and 3D extrusions, and accelerated wheel zoom | AI-assisted implementation; font and geographic/elevation data retain their own source attribution. |
| 2026-11-28 | Codex applied the user's dark-mode direction, replaced the dropdown with My Map / Friends scope switching, added progressive bottom blur, and updated shared documentation | AI-assisted UI, map styling and documentation. Friends remains an empty scope without accounts or shared data. |
| 2026-11-28 | Codex implemented the user’s add-entry and lifted-map chooser reference, integrated official MingCute filled icons, and updated shared documentation | AI-assisted UI and interaction code. Photos/Note/Audio/Video choices were confirmed by the user; creation editors, capture, uploads and saving are not implemented. |
| 2026-11-28 | Codex refined the chooser’s live drag coupling and snap points, removed hover effects, mirrored the progressive blur at the top and refined simulated status chrome | AI-assisted interaction and visual refinement; the browser status bar is not a native iOS implementation. |
| 2026-11-28 | Codex replaced the chooser’s colored icon pills with custom framed photo, paper, waveform and video tiles, including original sample illustration artwork | AI-assisted icon artwork, styling and documentation, requested for the chooser only. No map markers, stacking, authentic memories or media editors were added. |
| 2026-11-28 | Codex extended the chooser into photo/video demo libraries, note writing, real local audio recording, location review and session-only geographic placement with a tile spin/drop; updated shared docs | AI-assisted interface/code/documentation. Stock assets retain Unsplash/Mixkit provenance and are not authentic team memories or AI-generated media. Locations are demo metadata; no upload, EXIF extraction, device-library access, backend persistence or sharing is implemented. End-to-end verification must be reported separately. |
| 2026-11-28 | Claude restored subtle liquid-glass styling, renamed Your Map to My Map, and rebuilt the profile card with photo, friends and account sections | AI-assisted UI and documentation. No people or account details were invented. |
| 2026-11-28 | Claude built in-card profile screens for friends, requests, email, phone and password, and removed the Private by default tag | AI-assisted UI and documentation. Searches find no one without an account service; photo/contact values are session-only, and passwords are not changed or stored. |
| 2026-11-28 | Codex expanded the stock gallery, added Location search and editable date review, separated addedAt, refined the draft marker, waveform and continuous placement arc, and updated shared docs | AI-assisted UI/code/documentation. Additional stock images retain source credits; sample dates/locations are not EXIF. Photon receives queries/map coordinates; media remains local. Latest end-to-end checks must be recorded separately. |

Append relevant future AI-assisted work so the team can meet the challenge's disclosure requirement.
