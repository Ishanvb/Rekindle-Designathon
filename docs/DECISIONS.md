# Decision log

Use statuses **confirmed requirement**, **provisional implementation**, **proposal**, **open**, and **superseded**. Log significant changes chronologically with rationale and affected files. A working prototype choice does not automatically resolve an open product question.

## 2026-11-28 — Product contracts

**Confirmed requirements from the supplied brief:** map-first shallow architecture; top-centre selector and top-right profile; contextual trays; expressive personal memories; daily opt-in timeline with empty days and exit to all dates; map movement tied to time; spatial stacking; private defaults and intentional sharing; separate original/upload dates; mixed media and multiple map associations; mobile-first web with desktop access. Social features remain secondary. No conventional bottom navigation, feed, tracking or popularity metrics.

**Source limitation:** no wireframe image or exact Peng Zheng URL was provided. Structural descriptions are captured; an unseen image has not been verified. The Family Values article was read and linked in DESIGN.

## 2026-11-28 — Initialization and initial-screen authorization

**Confirmed task authorization:** the pasted brief says documentation only, while the user's direct accompanying request also asks for initial interactive phone screens. Create both the shared documentation and a bounded initial browser shell. Do not infer authorization to finish every product feature or deploy an unrelated hosted project.

**Provisional implementation:** native HTML/CSS/JS and Node built-ins, since the repository has no existing stack and the initial prototype needs no packages or credentials. Rationale: easy local setup, small reviewable screen study, no dependency installation. Final frontend remains open.

**Provisional implementation:** “Rekindle” project label; warm neutral/charcoal/orange tokens; system fonts; desktop phone studio; local SVG schematic; demo photographs. These enable initial screens without claiming final branding, real map integration or a final desktop app layout.

**Provisional implementation:** floating + with a focused note form; browser-local persistence; hidden other-date artefacts during timeline; empty days retain camera; date picker for long jumps; fixed illustrative stack thresholds. These choices are reversible interaction studies, not team-approved final designs.

## 2026-11-28 — Phone-only real-map revision

**Confirmed user direction:** only the phone on the page. Remove all surrounding text, demo memories/media and bottom controls. Keep a real map, expanding glass dropdown and profile. The teammate will supply authentic media. User additionally requested a realistic, shader-enhanced Earth globe that continuously becomes a usable detailed map.

**Superseded:** presentation studio UI, schematic map, demo photos/notes, fixture friend/group maps, bottom creation/timeline controls and local-note creation UI. Future product contracts remain; their screens are deferred.

**Implementation decision:** MapLibre GL JS 6.20.0 with OpenFreeMap vector geography and NASA GIBS Blue Marble Earth imagery. Rationale: one coordinate-based globe/street renderer, custom styles, real geographical camera transitions, no token requirement, no need to build a second disconnected Earth scene. Mapbox would need credentials. The final frontend framework remains open.

**Implementation decision:** globe atmosphere uses the SDK's scattering shader; a dark CSS space backdrop complements it. Earth imagery transitions to a light, Apple-inspired vector map across zoom 5.2–7.2. It is not Apple MapKit or an exact clone of Apple's renderer. Network access and attribution are required.

**Provisional interaction study:** the map pill itself grows into a padded 32px-radius card inset 16px from screen edges; profile uses matching glass. No fake collections or people. Final visual refinement awaits user inspiration. `Home`/`End` are keyboard-only globe/city shortcuts, not permanent UI.

## 2026-11-28 — Reference, typography, continuity and 3D

**Confirmed latest direction:** the supplied Apple Maps globe image is the visual reference. Use a stylized/cartographic globe with lighting, not photographic realism. Keep more colour at world zoom and gradually desaturate into grey streets. Make zoom substantially easier. Use **Allo, primarily Medium**, including country/city/map labels. Support simple real building volumes and map pitch/rotation.

**Superseded:** NASA imagery and the photographic-to-vector crossfade. The earlier experiment remains historical context only; it is absent from runtime. The initial dark-at-all-zooms study is also superseded by continuous globe colour → grey streets.

**Implemented:** OpenFreeMap vector geography at every zoom; Mapzen elevation for coloured relief/hillshade; atmospheric scattering on the globe; colour interpolation zoom 3–13; Allo 1.1.1 locally hosted under SIL OFL, with local map font faces and Noto for unsupported scripts. Real vector building footprints use available render heights, with a small fallback where missing. Max pitch 70°. Around-point easing is unsupported on globe, so accelerated wheel zoom is centred and uses a smooth accumulated target rather than the SDK's one-level burst cap.

**Data limitation:** simple building volumes cannot guarantee surveyed heights or complete worldwide coverage. There is no landmark photogrammetry. Font, map and terrain attribution are retained.

## 2026-11-28 — Contrast and road restraint

**Confirmed user direction:** geographic text must remain high-contrast and crisp. Highways should not dominate this memory map. Remove highway shields/route numbers and yellow emphasis; use narrower neutral road strokes. Labels use opaque text, opposing sharp halos and readable minimum sizes. Map canvas uses antialiasing and 2×–3× resolution. Keep the shared map/3D/Allo revision pushed to GitHub; user explicitly requested the updates be pushed as major work completes.

## 2026-11-28 — Dark mode, map switcher and progressive blur

**Confirmed latest user direction:** use dark mode for both the interface and map. Replace the expanding Your Map dropdown with a permanent **Your Map / Friends** segmented switcher. Add progressive blur along the bottom of the screen. Preserve the phone-only presentation, profile, real geography, Allo typography and restrained road hierarchy.

**Superseded:** the expanding map card and chevron, light glass surfaces, light street palette and zoom-dependent text inversion. Earlier palette and dropdown entries above remain historical context.

**Implementation:** colored navy/teal globe transitions to muted charcoal streets; all labels remain pale with crisp dark halos. The switcher changes session scope while keeping one mounted map and preserving the camera. Radio-group keyboard selection supports arrows, Home and End. Friends remains empty until real shared data is integrated; no accounts or people are invented. The profile uses dark glass and its personal-map entry selects Your Map and closes the panel. Graduated masked backdrop blur softens the bottom without intercepting map gestures; attribution remains readable above it.

**Workflow direction:** the user explicitly requested the localhost preview remain running for map testing. Keep completed revisions pushed to the existing GitHub repository under their earlier authorization.

## 2026-11-28 — Add entry and lifted-map chooser

**Confirmed latest user direction:** add a small horizontal plus pill at the bottom, matching the top switcher’s glass styling. Use filled MingCute icons. Opening reveals a black lower chooser while the existing map UI moves upward into a rounded, dimmed card. The supplied screenshot is a layout/motion reference. The phone frame remains fixed. Individual creation screens are explicitly deferred to the next pass.

**Confirmed type set:** the user selected Photos, Note, Audio and Video in response to the clarification question. The screenshot supplies the layout/motion reference rather than its literal labels. A choice receives a selection highlight and exposes an event for future integration. No capture, file picker, permission, upload or save flow is connected; individual editors remain deferred.

**Interaction contract:** preserve the mounted map and geographic camera, stop active movement on opening, make the lifted background inert, contain modal focus, and restore focus to the plus pill on dismissal. Tapping the raised map, the handle, downward drag and Escape close the tray. Reduced motion removes the travel/scale transition.

**Superseded:** the blanket deferral of all creation UI. The add entry and chooser are now in scope; individual editors and persisted memories remain deferred.

## 2026-11-28 — Add-tray surface refinement

**Confirmed user refinement:** keep the exposed area around the lifted map’s rounded corners pure black. Explicitly clip map content and effects to the surface, with a subtle 10%-white border following its lower edge.

**Implemented styling:** option rows span the tray width with 16px outer insets, 44px corner radii and 4px vertical gaps. Their white fill is 5% at rest, 8% on hover and 10% when selected. The wider pill-like rows echo the lifted card while preserving the colored MingCute icon pills.

## 2026-11-28 — Continuous tray drag and fixed system chrome

**Confirmed latest user direction:** the handle must move fluidly upward to expand the choices and downward to return the map. Couple map position/scale, dimming and subtle blur with option greying/fading throughout the drag. Remove hover styling; feedback comes from taps, presses and dragging. This supersedes the earlier 8%-white hover fill.

**Implemented interaction:** one live lift value drives the composition, with closed/standard/expanded stops at 0/294/450px. Expanded rows grow while preserving 4px gaps and the 8px/4px/8px spacing around the handle mark. Position and recent velocity determine the release snap, with mild resistance above the maximum. Handle tap/Enter closes, ArrowUp expands, ArrowDown returns to standard then closes, and Escape/raised-map click dismiss. Modal focus and camera preservation remain unchanged.

**System chrome refinement:** add a fixed 76px progressive top blur mirroring the bottom’s six-layer stack and stopping before the controls. Use system/SF 17px/600 status typography, refined icons, a 59px status region and a 124×36px island. These are browser-prototype proportions for the existing 390×844 screen, not a claim of exact native UI for a specified iPhone model.

## 2026-11-28 — Quiet attribution for the internal preview

The user requested hiding the visible OpenFreeMap watermark during internal design experiments. Start the compact attribution control closed, including before source metadata loads. The small info button still reveals all provider credits on demand; no source attribution is deleted.

## 2026-11-28 — Place view design pass (STC)

**Confirmed user direction:** design the screen that appears after selecting a place on the map, starting with the University of Waterloo Science Teaching Complex (STC). The user supplied a mockup: an isometric building above a rounded sheet titled with the experience count, a "Sort Recent" label and dated entry rows. This pass is **screens only**. Pin selection, transitions, row actions and animation are explicitly deferred. Photo, annotation and audio detail designs will be supplied by the user next.

**Confirmed answers:** use dark mode to match the app (the mockup's light grey is a wireframe). The building comes from the live 3D map, not an illustration. Leave the top of this screen empty while the user designs its buttons, so the switcher and profile are hidden here. Use the mockup's entry text as text-only fixtures. There are no photos or audio, so row thumbnails are omitted.

**Implementation:** the `?screen=place` URL is a design-preview switch, not navigation. The same map mounts tilted over STC, with camera padding framing it above the sheet. STC's real OpenStreetMap footprint (way 370204260, 5 levels) is extruded in pale grey while other buildings recede to 38% opacity. The sheet uses dark glass, 20px-radius rows, a muted date and a fading title truncation. The header count is derived from the data. The mockup's "12" and its duplicated Oct 14 row were treated as filler, so three distinct entries are shown. "Sort Recent" is a static label; entries are ordered by experience date, newest first.

**Proposal accepted by the user — folder per screen:** new screens live in their own folder under `src/`, starting with `src/place/`. Existing flat files are not reorganised. The place module touches shared code only through two lines in `src/app.js`, an import and `initPlacePreview(...)`/`attach(memoryMap)`, plus a syntax-check entry in `package.json`. Future photo, annotation and audio detail screens are expected to join `src/place/` or sibling folders.

**User request:** add a back button to return from the place preview to the default page. It is a top-left glass circle that mirrors the profile button and is a plain link to `/`. This supersedes "leave the top empty" for the left side only; the remaining top-bar design is still the user's.

**Open:** sort options; whether rows gain thumbnails or media-type indicators once real media exists; the top-bar controls for this screen; whether other buildings fade or are hidden; sheet height and drag behaviour.

## Open alignment register

| Question | Current proposal or study | Status / next evidence |
| --- | --- | --- |
| Product name and branding | Rekindle project label only | Open — team direction |
| Final palette and typography | Dark UI/map; glass controls; Allo Medium; colorful globe/charcoal streets | Dark direction and typeface confirmed; detailed refinement remains open |
| Creation entry | Bottom glass plus pill opens lifted-map chooser | Confirmed direction; implementation subject to visual review |
| Creation tray layout | Black chooser with colored icon pills; Photos/Note/Audio/Video | Opening layout and type set confirmed; individual editors remain open |
| Friend discovery/invitations | No working flow | Open — scope and privacy review |
| Organization within Friends | Your Map / Friends switcher confirmed; Friends currently empty | Open — evaluate authentic people/group collections and permissions |
| Surrounding memories during timeline | Timeline deferred; choose context behaviour later | Open — compare faint context |
| Camera on distant same-day locations | Real geographic flyTo available; multi-location bounds policy open | Open — map SDK fit-bounds experiment |
| Empty-day timeline behaviour | Timeline deferred; behaviour remains open | Open — test continuity |
| Fast month/year navigation | Timeline deferred; compare date jump/momentum | Open — compare momentum/acceleration |
| Chronological connections | No route lines | Open — avoid implying verified travel |
| Clustering and zoom thresholds | Deferred until real geographic media layers | Open — choose SDK, test dense data |
| Frontend framework | Native JS shell with MapLibre; final framework still open | Open — collaborative stack selection |
| Mapping library | MapLibre + OpenFreeMap/Mapzen relief implemented | Selected for current foundation — review production service needs |
| Shared backend/auth | No active persistence adapter | Open — evaluate cross-device needs |
| Responsive desktop product | Phone only; no outside UI | Open — desktop product design |
| Responsibility split | Clear module boundaries, no named owners | Open — four-person team alignment |

Suggested next order: review initial screens/wireframe, confirm framework, agree media schema and access model, assign module owners, implement real coordinates/camera and clustering, then shared persistence if needed. Record decisions here as the team makes them.
