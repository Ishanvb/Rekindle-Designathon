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

Implemented (foundation, on `main`): phone-only responsive shell, simulated iOS hardware/status chrome, grey touch cursor, real MapLibre globe and street navigation, stylized vector Earth at world zoom, elevation colour relief and hillshade, atmospheric scattering shader, dark space backdrop, high-contrast Allo Medium UI/map labels, My Map / Friends session-scope switching, a matching dark glass profile panel, and progressive top/bottom blur that passes gestures through. The switcher preserves the map and camera; Friends has no shared data yet.

In progress (demo build): place/memory fixtures for about 14 real places; AI miniature renders as map markers with memory thumbnails stacked behind; city stacks at low zoom; building detail tray with photo, video, voice memo and journal playback; opt-in daily timeline; city-to-city plane flight. Stretch: presenter-only live miniature generation.

Implemented (add chooser, teammates): The plus pill opens a black add chooser with colored icon pills and four confirmed types: Photos, Note, Audio and Video. Selection highlights a type for future editor integration. The tray supports continuous handle dragging, standard/expanded/closed snap points, coupled dim/blur and option fade/desaturation, keyboard equivalents, modal focus and reduced motion while preserving the persistent map. Hover styling is absent. System status chrome uses separate system typography and refined iPhone-like proportions.

Absent: authentication, actual sharing/permissions, uploads, creation UI, cross-device sync, GPS and native installation. Internet is required for map tiles. The map is not Apple MapKit, and building heights depend on source data. Fixtures and static media are not a real backend; say so in the demo.

## Parallel task — four media creation flows (Raghav)

Latest refinement: small titles, icon-only Back with no Cancel button, soft gallery scroll-edge blur/fades, unboxed video duration text, a smoothed red recording-history timeline and a slower central lift/turn/drop with temporary background dimming and landing particles. Browser checks verified these gallery/placement changes. A temporary synthetic-audio harness verified live signal rendering, pause/resume and recording-to-playback completion without accessing a physical microphone; the harness was removed afterward. Hardware capture remains unverified.

Eshan’s authentic media should eventually replace the stock library. Its source was not found in the repository or nearby Markdown, and the user explicitly deferred this import until Eshan fixes it. Keep the current stock library in place and identified as stock.

**Latest user instruction:** extend the add chooser into photo, note, audio and video creation states. The black lower area is a split view; the upper map stays visible and undimmed in every state. Photos/video use a selectable demo grid, then preview and location confirmation. Notes get a simple writing field. Audio gets a large waveform, timer and pause/stop controls. Confirmed additions use the framed media tile with a floating 3D spin/drop into the map. Keep the UI restrained, with minimal copy and large rounded actions.

The existing foundation remains: phone-only responsive shell, simulated system chrome, grey touch cursor, dark MapLibre globe/street navigation, stylized vector Earth, relief/hillshade, atmosphere, continuous charcoal-street palette, real building volumes, high-contrast Allo labels, My Map / Friends switcher, profile and decorative progressive top/bottom blur. The plus and custom chooser tiles retain their glass/black split composition, continuous handle dragging, keyboard support, no-hover rule and reduced-motion treatment. The earlier whole-map dimming/blur is superseded.

This pass adds local creation states: eight licensed demo photos and three playable video clips with posters; note writing/review; explicit real microphone capture with pause/resume/stop; content review; geographic location adjustment by panning beneath a centre target; private session-only placement; and the tile spin/drop animation. Video trim controls preview a start/end range without re-encoding the original file. Browser checks verified photo/note/video selection, review and placement, map adjustment, Cancel camera restoration, Back/Escape, tray resizing, private scope visibility, video seeking/playback and trim endpoints. Audio's idle layout was checked in the browser; automated lifecycle tests cover permission, pause timing, stop, cancellation and Blob handoff. Physical microphone capture has not been verified.

**Prototype boundaries:** demo photo/video coordinates are manually assigned approximations, marked as demo data. There is no EXIF extraction or device photo-library access. The map starts empty; no sample memories are preloaded. Confirmed additions and recordings exist only for the session and disappear on reload. No media is uploaded. Friends remains empty, with no accounts, actual sharing/permissions, persistent storage, cross-device sync, geolocation or native installation. Real microphone recording requires explicit browser permission and is not replaced by a fake waveform/recording on failure. Internet remains necessary for map tiles.

**Deferred:** tile stacking/clustering, full memory details/management, original-date editing, mixed-media creation, authentic team-library import, timeline, durable saving/uploads and collaboration. The earlier sample-map/friend fixtures stay removed. The map is not Apple MapKit; building height/coverage depends on source data. Framework, backend, branding and remaining product layouts are open.

The profile card retains the teammate’s photo, friends and account screens. Photo selection is an explicit local file picker; its preview and email/phone values last only for the session. Friend search/requests/management show honest empty states without an account service. Password submission validates and clears fields but does not change or store a password. The card no longer links to the map, and its former Private by default tag is removed. No hover effects are used.

Merged browser checks also passed profile Add friends, Back/Escape and photo selection/review/placement with one map canvas and no browser errors. The merged build and 17 tests passed. Profile account-form changes and physical microphone capture were not tested.

## Exploration backlog

Refine the current editor progression with user review, then explore multi-person stacks, accessible memory details, accelerated timeline navigation, nearby-date context, exact zoom thresholds, multi-location day traversal and optional chronological connections. These future ideas must not be presented as implemented features or tracked routes.

## Out of scope

Social feeds, recommendation algorithms, likes/follower counts, public location broadcasting, continuous background GPS, production-scale social infrastructure and unnecessary AI-generated content. (The place miniatures are deliberate, disclosed AI renders requested by the user; memory media itself is never AI-generated.) Do not add these to make the prototype appear fuller.

## Four-minute demo

The eventual presentation should open a populated personal map, zoom into/out of tactile stacks, inspect a meaningful memory, activate the daily timeline and retrace several days/places, exit to all memories, switch to a group and create a memory. Demonstrate a separate-device contribution only if actually implemented. Prefer authentic team memories and recordings, with consent, when replacing fixtures.

For this demo build (about 4 min): open on the globe showing four city stacks → zoom into Toronto, where the stacks separate into miniatures among plain building boxes → open the Pho Tien Thanh tray (photo, voice memo, journal) → turn on the timeline and step through Toronto/Waterloo days → step to the first Barcelona day and let the plane fly → open Sagrada Família → step to Delhi (second flight) → open Palm Green → exit the timeline to show all dates. Show the My Map / Friends switcher briefly (Friends is empty by design). Mention honestly that the miniatures are AI renders and the data is static fixtures. The audience scans the QR code for a view-only copy.

Also show the plus-to-chooser transition (live expansion, dismissal, type selection); do not present it as working media capture or saving.

For this pass, demonstrate the real map and globe, open the chooser, select a demo photo, adjust its proposed location and add its tile. Show note writing, video playback/trim preview, and explicit audio recording only when microphone access is available and verified. Demonstrate back/dismissal and keyboard paths as well as the placement motion. State that library coordinates are demo metadata and that added memories are session-only. Do not present this as EXIF import, backend saving, sharing, a device installation or an implemented timeline.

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
| 2026-11-28 | Codex applied the user's dark-mode direction, replaced the dropdown with My Map / Friends scope switching, added progressive bottom blur, and updated shared documentation | AI-assisted UI, map styling and documentation. Friends remains an empty scope without accounts or shared data. |
| 2026-11-28 | Codex implemented the user’s add-entry and lifted-map chooser reference, integrated official MingCute filled icons, and updated shared documentation | AI-assisted UI and interaction code. Photos/Note/Audio/Video choices were confirmed by the user; creation editors, capture, uploads and saving are not implemented. |
| 2026-11-28 | Codex refined the chooser’s live drag coupling and snap points, removed hover effects, mirrored the progressive blur at the top and refined simulated status chrome | AI-assisted interaction and visual refinement; the browser status bar is not a native iOS implementation. |
| 2026-11-28 | Codex replaced the chooser’s colored icon pills with custom framed photo, paper, waveform and video tiles, including original sample illustration artwork | AI-assisted icon artwork, styling and documentation, requested for the chooser only. No map markers, stacking, authentic memories or media editors were added. |
| 2026-11-28 | Codex extended the chooser into photo/video demo libraries, note writing, real local audio recording, location review and session-only geographic placement with a tile spin/drop; updated shared docs | AI-assisted interface/code/documentation. Stock assets retain Unsplash/Mixkit provenance and are not authentic team memories or AI-generated media. Locations are demo metadata; no upload, EXIF extraction, device-library access, backend persistence or sharing is implemented. End-to-end verification must be reported separately. |
| 2026-11-28 | Claude restored subtle liquid-glass styling, renamed Your Map to My Map, and rebuilt the profile card with photo, friends and account sections | AI-assisted UI and documentation. No people or account details were invented. |
| 2026-11-28 | Claude built in-card profile screens for friends, requests, email, phone and password, and removed the Private by default tag | AI-assisted UI and documentation. Searches find no one without an account service; photo/contact values are session-only, and passwords are not changed or stored. |

| 2026-11-28 | Claude Code built the static STC place-view design screen from the user's mockup: dark entry sheet, live tilted map framing on the team's shared STC place and miniature | AI-assisted UI implementation. Entry text is the user's mockup content used as a labelled design fixture, not authentic or persisted memories. There is no pin selection or navigation. |

| 2026-11-28 | Claude Code wired the STC miniature tap to the place view and built the entry page from the user's mockup (header, framed photo, time, inactive play control, annotation) | AI-assisted UI implementation. Nov 28 uses the team's authentic STC photo and the user's own annotation text. Other entries remain text-only mockup fixtures, and no audio exists yet. |

Append relevant future AI-assisted work so the team can meet the challenge's disclosure requirement.
