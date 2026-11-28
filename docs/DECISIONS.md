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

## Open alignment register

| Question | Current proposal or study | Status / next evidence |
| --- | --- | --- |
| Product name and branding | Rekindle project label only | Open — team direction |
| Final palette and typography | Neutral phone stage; glass controls; Allo Medium confirmed; colourful globe/grey streets | Typeface confirmed; palette refinement remains open |
| Creation entry | Deferred; consider lightweight entry when media work begins | Open — interaction test |
| Creation tray layout | Deferred; no creation UI currently | Open — test mixed media flow |
| Friend discovery/invitations | No working flow | Open — scope and privacy review |
| Selector organization for friends/groups | Only personal map; no fake collections | Open — evaluate real collection sizes |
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
