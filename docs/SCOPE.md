# Scope and demonstration

## Priority order from the brief

| Priority | Intended capability |
| --- | --- |
| P0 — Essential | Interactive full-screen map; minimal controls; personal data; photographic memories; annotations; contextual detail; creation; zoom grouping; daily timeline; geographical camera movement through time; map switching; mobile/desktop usability |
| P1 — Important | Voice recording/playback; group maps; cross-device contributions; refined stacks; dynamic trays; privacy/sharing controls; persisted creation |
| P2 — Secondary | Friends/invitations; individual friend maps; video; profile customization; comprehensive settings; advanced import/search; overlapping personal maps |

This is the overall product backlog, not a claim that every P0 is finished in the first shell. Quality of the defining map/memory/zoom/timeline experience takes priority over feature count.

## Current task — map foundation

**Latest user instruction:** remove every element outside the phone and all sample media, annotations and bottom product controls. Use dark mode for the UI and map, replace the dropdown with a permanent Your Map / Friends segmented switcher, and add progressive bottom blur. Preserve worldwide/globe zoom and the dark glass profile. Keep the map as the main surface.

Implemented: phone-only responsive shell, simulated iOS hardware/status chrome, grey touch cursor, real MapLibre globe and street navigation, stylized vector Earth at world zoom, elevation colour relief and hillshade, atmospheric scattering shader, dark space backdrop, continuous desaturation into detailed charcoal streets, simple real 3D building footprints/heights, high-contrast Allo Medium UI/map labels, Your Map / Friends session-scope switching, a matching dark glass profile panel, and progressive bottom blur that passes gestures through. The switcher preserves the map and camera; Friends has no shared data yet.

Deferred from the initial study: timeline, memory creation/details, note persistence, illustrative stacking, sample maps/friends and all media artefacts. The teammate will supply authentic photos, annotations, audio and videos. No old fixtures are rendered. Calendar helpers and a geographic camera integration point remain ready for future work.

Absent: authentication, actual sharing/permissions, uploads, cross-device sync, GPS, media playback and native installation. Internet is required for real map tiles. The map is not Apple MapKit, and building heights/coverage depend on source data. Framework, backend, final branding, media layouts and timeline UI remain open.

## Exploration backlog

Explore lightweight creation entries, tray progression, multi-person stacks, voice waveforms, accelerated timeline navigation, nearby date context, exact zoom thresholds, multi-location day traversal and optional chronological connections. These ideas must not be presented as accepted requirements or tracked routes.

## Out of scope

Social feeds, recommendation algorithms, likes/follower counts, public location broadcasting, continuous background GPS, production-scale social infrastructure and unnecessary AI-generated content. Do not add these to make the prototype appear fuller.

## Four-minute demo

The eventual presentation should open a populated personal map, zoom into/out of tactile stacks, inspect a meaningful memory, activate the daily timeline and retrace several days/places, exit to all memories, switch to a group and create a memory. Demonstrate a separate-device contribution only if actually implemented. Prefer authentic team memories and recordings, with consent, when replacing fixtures.

For the current foundation, demonstrate real Toronto street detail, pan/zoom out to the stylized map globe, the atmospheric rim, the continuous return to charcoal streets and tilted building volumes, the Your Map / Friends switcher, dark glass profile, and graduated bottom blur. Do not demo memory/timeline features until they are added with authentic content.

## AI-use disclosure log

| Date | Contribution | Disclosure |
| --- | --- | --- |
| 2026-11-28 | Codex organized the supplied product brief into shared docs and authored the initial HTML/CSS/JS phone prototype, schematic map and validation tooling | AI-assisted documentation, code and interface drafting; human team review pending. Demo photographs are stock images, not AI-generated or authentic team memories. |
| 2026-11-28 | Codex revised the shell to phone-only, integrated MapLibre/OpenFreeMap/NASA GIBS, styled the globe/street transition and glass popovers, and updated shared documentation | AI-assisted code/style/documentation. Earth imagery comes from NASA; geographical data comes from OpenStreetMap/OpenMapTiles/OpenFreeMap. |
| 2026-11-28 | User refined direction with Apple Maps reference, Allo typeface and 3D building request; Codex removed photographic globe, implemented continuous vector palette, relief lighting, Allo labels and 3D extrusions, and accelerated wheel zoom | AI-assisted implementation; font and geographic/elevation data retain their own source attribution. |
| 2026-11-28 | Codex applied the user's dark-mode direction, replaced the dropdown with Your Map / Friends scope switching, added progressive bottom blur, and updated shared documentation | AI-assisted UI, map styling and documentation. Friends remains an empty scope without accounts or shared data. |
| 2026-11-28 | Claude re-added subtle liquid-glass styling, renamed Your Map to My Map, and rebuilt the profile card with photo, friends and account sections | AI-assisted UI and documentation. Friend and account rows are not yet functional; no people or account details were invented. |
| 2026-11-28 | Claude built in-card profile screens (add friends, requests, friends, email, phone, password) and removed the Private by default tag | AI-assisted UI and documentation. No account service: searches find no one, email/phone persist for the session only, passwords are never changed or stored. |

Append relevant future AI-assisted work so the team can meet the challenge's disclosure requirement.
