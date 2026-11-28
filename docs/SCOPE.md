# Scope and demonstration

## Priority order from the brief

| Priority | Intended capability |
| --- | --- |
| P0 — Essential | Interactive full-screen map; minimal controls; personal data; photographic memories; annotations; contextual detail; creation; zoom grouping; daily timeline; geographical camera movement through time; map switching; mobile/desktop usability |
| P1 — Important | Voice recording/playback; group maps; cross-device contributions; refined stacks; dynamic trays; privacy/sharing controls; persisted creation |
| P2 — Secondary | Friends/invitations; individual friend maps; video; profile customization; comprehensive settings; advanced import/search; overlapping personal maps |

This is the overall product backlog, not a claim that every P0 is finished in the first shell. Quality of the defining map/memory/zoom/timeline experience takes priority over feature count.

## Current task — demo build (2026-11-28)

**Latest direction:** populate the globe with one real person's recent trip, Toronto → Waterloo → Barcelona → New Delhi, using authentic team media. Build guide and ownership: [CLAUDE.md](../CLAUDE.md). Map look: day/night globes, area names only, plain 3D building boxes, detailed miniatures only for visited places (DECISIONS, "Day/night globes").

Implemented (foundation, on `main`): phone-only responsive shell, simulated iOS hardware/status chrome, grey touch cursor, real MapLibre globe and street navigation, stylized vector Earth at world zoom, elevation colour relief and hillshade, atmospheric scattering shader, dark space backdrop, high-contrast Allo Medium UI/map labels, Your Map / Friends session-scope switching, a matching dark glass profile panel, and progressive bottom blur that passes gestures through. The switcher preserves the map and camera; Friends has no shared data yet.

In progress (demo build): place/memory fixtures for about 14 real places; AI miniature renders as map markers with memory thumbnails stacked behind; city stacks at low zoom; building detail tray with photo, video, voice memo and journal playback; opt-in daily timeline; city-to-city plane flight. Stretch: presenter-only live miniature generation.

Absent: authentication, actual sharing/permissions, uploads, creation UI, cross-device sync, GPS and native installation. Internet is required for map tiles. The map is not Apple MapKit, and building heights depend on source data. Fixtures and static media are not a real backend; say so in the demo.

## Exploration backlog

Explore lightweight creation entries, tray progression, multi-person stacks, voice waveforms, accelerated timeline navigation, nearby date context, exact zoom thresholds, multi-location day traversal and optional chronological connections. These ideas must not be presented as accepted requirements or tracked routes.

## Out of scope

Social feeds, recommendation algorithms, likes/follower counts, public location broadcasting, continuous background GPS, production-scale social infrastructure and unnecessary AI-generated content. (The place miniatures are deliberate, disclosed AI renders requested by the user; memory media itself is never AI-generated.) Do not add these to make the prototype appear fuller.

## Four-minute demo

The eventual presentation should open a populated personal map, zoom into/out of tactile stacks, inspect a meaningful memory, activate the daily timeline and retrace several days/places, exit to all memories, switch to a group and create a memory. Demonstrate a separate-device contribution only if actually implemented. Prefer authentic team memories and recordings, with consent, when replacing fixtures.

For this demo build (about 4 min): open on the globe showing four city stacks → zoom into Toronto, where the stacks separate into miniatures among plain building boxes → open the Pho Tien Thanh tray (photo, voice memo, journal) → turn on the timeline and step through Toronto/Waterloo days → step to the first Barcelona day and let the plane fly → open Sagrada Família → step to Delhi (second flight) → open Palm Green → exit the timeline to show all dates. Show the Your Map / Friends switcher briefly (Friends is empty by design). Mention honestly that the miniatures are AI renders and the data is static fixtures. The audience scans the QR code for a view-only copy.

## AI-use disclosure log

| Date | Contribution | Disclosure |
| --- | --- | --- |
| 2026-11-28 | Codex organized the supplied product brief into shared docs and authored the initial HTML/CSS/JS phone prototype, schematic map and validation tooling | AI-assisted documentation, code and interface drafting; human team review pending. Demo photographs are stock images, not AI-generated or authentic team memories. |
| 2026-11-28 | Codex revised the shell to phone-only, integrated MapLibre/OpenFreeMap/NASA GIBS, styled the globe/street transition and glass popovers, and updated shared documentation | AI-assisted code/style/documentation. Earth imagery comes from NASA; geographical data comes from OpenStreetMap/OpenMapTiles/OpenFreeMap. |
| 2026-11-28 | User refined direction with Apple Maps reference, Allo typeface and 3D building request; Codex removed photographic globe, implemented continuous vector palette, relief lighting, Allo labels and 3D extrusions, and accelerated wheel zoom | AI-assisted implementation; font and geographic/elevation data retain their own source attribution. |
| 2026-11-28 | Codex applied the user's dark-mode direction, replaced the dropdown with Your Map / Friends scope switching, added progressive bottom blur, and updated shared documentation | AI-assisted UI, map styling and documentation. Friends remains an empty scope without accounts or shared data. |
| 2026-11-28 | Claude (Claude Code) wrote the CLAUDE.md build guide, aligned the shared docs, built the miniature render pipeline, merged the dark-mode/switcher commit and added the globe star/glow backdrop | AI-assisted code and documentation; team review pending. |
| 2026-11-28 | A second Claude Code session restyled the map into the natural day globe (a pastel/fog experiment was tried and rejected) | AI-assisted map styling. |
| 2026-11-28 | Planned: place miniatures generated with an AI image model from building photos/Street View references (CLAUDE.md §7) | AI-generated imagery; disclose on the slide. Memory photos, videos, audio and journal entries are authentic team content. |

Append relevant future AI-assisted work so the team can meet the challenge's disclosure requirement.
