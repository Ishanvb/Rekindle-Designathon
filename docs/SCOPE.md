# Scope and demonstration

## Priority order from the brief

| Priority | Intended capability |
| --- | --- |
| P0 — Essential | Interactive full-screen map; minimal controls; personal data; photographic memories; annotations; contextual detail; creation; zoom grouping; daily timeline; geographical camera movement through time; map switching; mobile/desktop usability |
| P1 — Important | Voice recording/playback; group maps; cross-device contributions; refined stacks; dynamic trays; privacy/sharing controls; persisted creation |
| P2 — Secondary | Friends/invitations; individual friend maps; video; profile customization; comprehensive settings; advanced import/search; overlapping personal maps |

This is the overall product backlog, not a claim that every P0 is finished in the first shell. Quality of the defining map/memory/zoom/timeline experience takes priority over feature count.

## Current task — map foundation

**Latest user instruction:** remove every element outside the phone and all sample media, annotations and bottom product controls. Focus on an actual beautiful map, worldwide/globe zoom, a liquid-glass-like expanding map selector and profile. Keep the design reserved while awaiting inspiration references.

Implemented: phone-only responsive shell, simulated iOS hardware/status chrome, grey touch cursor, real MapLibre globe and street navigation, stylized vector Earth at world zoom, elevation colour relief and hillshade, atmospheric scattering shader, dark space backdrop, continuous desaturation into detailed grey streets, simple real 3D building footprints/heights, Allo Medium UI/map labels, rounded inset glass map-selector expansion and matching profile panel. Only the personal collection is listed.

Deferred from the initial study: timeline, memory creation/details, note persistence, illustrative stacking, sample maps/friends and all media artefacts. The teammate will supply authentic photos, annotations, audio and videos. No old fixtures are rendered. Calendar helpers and a geographic camera integration point remain ready for future work.

Absent: authentication, actual sharing/permissions, uploads, cross-device sync, GPS, media playback and native installation. Internet is required for real map tiles. The map is not Apple MapKit, and building heights/coverage depend on source data. Framework, backend, final branding, media layouts and timeline UI remain open.

## Exploration backlog

Explore lightweight creation entries, tray progression, multi-person stacks, voice waveforms, accelerated timeline navigation, nearby date context, exact zoom thresholds, multi-location day traversal and optional chronological connections. These ideas must not be presented as accepted requirements or tracked routes.

## Out of scope

Social feeds, recommendation algorithms, likes/follower counts, public location broadcasting, continuous background GPS, production-scale social infrastructure and unnecessary AI-generated content. Do not add these to make the prototype appear fuller.

## Four-minute demo

The eventual presentation should open a populated personal map, zoom into/out of tactile stacks, inspect a meaningful memory, activate the daily timeline and retrace several days/places, exit to all memories, switch to a group and create a memory. Demonstrate a separate-device contribution only if actually implemented. Prefer authentic team memories and recordings, with consent, when replacing fixtures.

For the current foundation, demonstrate real Toronto street detail, pan/zoom out to the stylized map globe, the atmospheric rim, the continuous return to grey streets and tilted building volumes, and the expanding glass controls. Do not demo memory/timeline features until they are added with authentic content.

## AI-use disclosure log

| Date | Contribution | Disclosure |
| --- | --- | --- |
| 2026-11-28 | Codex organized the supplied product brief into shared docs and authored the initial HTML/CSS/JS phone prototype, schematic map and validation tooling | AI-assisted documentation, code and interface drafting; human team review pending. Demo photographs are stock images, not AI-generated or authentic team memories. |

Append relevant future AI-assisted work so the team can meet the challenge's disclosure requirement.

| 2026-11-28 | Codex revised the shell to phone-only, integrated MapLibre/OpenFreeMap/NASA GIBS, styled the globe/street transition and glass popovers, and updated shared documentation | AI-assisted code/style/documentation. Earth imagery comes from NASA; geographical data comes from OpenStreetMap/OpenMapTiles/OpenFreeMap. |
| 2026-11-28 | User refined direction with Apple Maps reference, Allo typeface and 3D building request; Codex removed photographic globe, implemented continuous vector palette, relief lighting, Allo labels and 3D extrusions, and accelerated wheel zoom | AI-assisted implementation; font and geographic/elevation data retain their own source attribution. |
