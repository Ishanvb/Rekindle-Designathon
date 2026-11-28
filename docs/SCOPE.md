# Scope and demonstration

## Priority order from the brief

| Priority | Intended capability |
| --- | --- |
| P0 — Essential | Interactive full-screen map; minimal controls; personal data; photographic memories; annotations; contextual detail; creation; zoom grouping; daily timeline; geographical camera movement through time; map switching; mobile/desktop usability |
| P1 — Important | Voice recording/playback; group maps; cross-device contributions; refined stacks; dynamic trays; privacy/sharing controls; persisted creation |
| P2 — Secondary | Friends/invitations; individual friend maps; video; profile customization; comprehensive settings; advanced import/search; overlapping personal maps |

This is the overall product backlog, not a claim that every P0 is finished in the first shell. Quality of the defining map/memory/zoom/timeline experience takes priority over feature count.

## Current task — merged map, team media and creation flows

Preserve both branches: the team’s natural globe/cartoon-city work, real-time sunlight, sky, geographic memory tiles and zoom-linked tilt; and the four creation flows with Location search, editable-date final review and private session placement. `src/places.js` owns static City/Place data; Photon is isolated in `src/geocoder.js`. Keep the phone-only shell, My Map / Friends, profile, dark glass controls, progressive blur and no-hover requirement.

The gallery now integrates 12 authentic team photos and two videos from `assets/memories/` before the 32 supplemental stock photos and three stock clips. `CLAUDE.md` maps authentic files to places. Authentic dates resolve from available capture metadata; otherwise use the current local upload/add day (`dateSource: 'upload-day'`). Dates stay editable and missing metadata does not block Add. The fallback is not a fabricated historical capture date. Supplemental stock retains demo location/date metadata and source credits.

The creation sequence is media → Location → Choose location → final content/place/date review → Add memory. A white dot/name pill marks the draft; final review locks the clear map against panning until location editing resumes. `addedAt` remains distinct from experienceDate. Addition uses the continuous approximately 1.5-second arc/spring motion, not a spin/hold. Audio uses real amplitude capsules/history, a time ruler and explicit controls. Stop releases the microphone and opens a recorded preview; Discard resets, Continue goes to Location and playback is deliberate. Video trim is preview metadata only. Gallery fades keep thumbnails inside their viewport.

All 14 authentic media items appear as geographic tiles on My Map by default at the team-assigned coordinates. The authentic fixtures restore on reload; new memory tiles/recordings remain session-only and clear. Supplemental stock is not seeded and no fake collection is created. The labelled people-location fixtures appear only in Friends. Profile photo/contact values are session-only and password forms do not update passwords. No media is uploaded; only Photon queries/selected coordinates leave the browser. No device geolocation, authentication, backend sharing or durable saving is implemented.

**Still planned:** complete memory viewers, dated timeline, city-to-city plane flights, mixed-media records and persistent storage. Building-miniature icons/city-building stacks and all decorative trees are removed; future memory stacking remains deferred. Do not present planned screens or upload-day fallback dates as verified historical trip playback.

**Earlier integration verification (2026-11-28; before icon/tree removal):** the combined browser build was checked with all 14 authentic tiles loaded, the 44-photo/five-video picker, clean gallery edges, real place search and reverse lookup after panning, automatic date fallback, retained date/trim edits, geographic placement, empty Friends scope and globe city grouping. The recorder was exercised with a silent synthetic MediaStream: Stop → preview/playback → Discard or Continue, at both 420px and 294px tray sizes. This verifies the recording flow and Blob handoff, not the physical microphone. Temporary QA pages were removed before packaging.

**Icon/tree removal verification (2026-11-28):** browser checks found no building miniatures or city-building stacks, all 14 seeded media tiles loaded, no decorative trees at street zoom 19.228/pitch 40, working pan, and all 14 tiles still visible after returning to the globe at zoom 1.15. No console errors were observed. Three static removal regressions passed. No frame-rate benchmark was performed.

## Exploration backlog

Refine the current editor progression with user review, then explore multi-person stacks, accessible memory details, accelerated timeline navigation, nearby-date context, exact zoom thresholds, multi-location day traversal and optional chronological connections. These future ideas must not be presented as implemented features or tracked routes.

## Out of scope

Social feeds, recommendation algorithms, likes/follower counts, public location broadcasting, continuous background GPS, production-scale social infrastructure and unnecessary AI-generated content. (Earlier miniature renders remain legacy assets; memory media itself is not AI-generated.) Do not add these to make the prototype appear fuller.

## Four-minute demo

The eventual presentation should open a populated personal map, zoom into/out of tactile stacks, inspect a meaningful memory, activate the daily timeline and retrace several days/places, exit to all memories, switch to a group and create a memory. Demonstrate a separate-device contribution only if actually implemented. Prefer authentic team memories and recordings, with consent, when replacing fixtures.

For the current merged build, show the real globe, sunlight, street city and geographic photo/video tiles; select an authentic photo, choose its location, review its automatic metadata/fallback date and add a session tile. Show note writing, video preview/trim and audio only to the extent actually verified. Distinguish authentic media from supplemental stock and seeded authentic fixtures from session additions. The eventual timeline/plane-flight demo above remains a target until those modules and real dates exist.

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
| 2026-11-28 | Claude added Find My / Life360-style live location sharing: avatar markers with live pulse, tap callout, bottom sheet, sharing switches, plus location helpers and tests | AI-assisted code and documentation. Friends are labelled demo data (src/demo-friends.js) and your position is simulated; no device location is read. |
| 2026-11-28 | Claude condensed the location sheet (battery chip, Map to Apple/Google Maps), centred selected people at street level, added Figma-style marker clusters, and fixed markers drifting from their coordinates | AI-assisted code and documentation. Friends remain labelled demo data. |
| 2026-11-28 | Codex expanded the stock gallery, added Location search and editable date review, separated addedAt, refined the draft marker, waveform and continuous placement arc, and updated shared docs | AI-assisted UI/code/documentation. Additional stock images retain source credits; sample dates/locations are not EXIF. Photon receives queries/map coordinates; media remains local. Latest end-to-end checks must be recorded separately. |
| 2026-11-28 | Codex reconciled the team map/city/sunlight/miniature build with the memory-creation flows and authentic-first gallery | AI-assisted integration and documentation. Team media retains its provenance; unknown dates are not fabricated. Supplemental stock and session-only saving remain explicit. Combined verification is reported separately. |
| 2026-11-28 | Codex added automatic capture-date handling with editable upload-day fallback and default placement of all 14 authentic team media assets | AI-assisted implementation/documentation. Upload-day fallback is not a verified historical date; authentic fixtures restore on reload while new memories remain session-only. |
| 2026-11-28 | Codex removed active building-miniature/city-building-stack decoration and decorative tree runtime while preserving geographic media tiles and base map buildings | AI-assisted code/documentation. The tree-specific repaint loop is removed; no measured FPS improvement is claimed. Legacy source/render provenance remains recorded. |

| 2026-11-28 | Claude Code built the static STC place-view design screen from the user's mockup: dark entry sheet, live tilted map framing on the team's shared STC place and miniature | AI-assisted UI implementation. Entry text is the user's mockup content used as a labelled design fixture, not authentic or persisted memories. There is no pin selection or navigation. |

| 2026-11-28 | Claude Code wired the STC miniature tap to the place view and built the entry page from the user's mockup (header, framed photo, time, inactive play control, annotation) | AI-assisted UI implementation. Nov 28 uses the team's authentic STC photo and the user's own annotation text. Other entries remain text-only mockup fixtures, and no audio exists yet. |

Append relevant future AI-assisted work so the team can meet the challenge's disclosure requirement.
