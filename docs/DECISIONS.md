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

**Confirmed latest user direction:** use dark mode for both the interface and map. Replace the expanding My Map dropdown with a permanent **My Map / Friends** segmented switcher. Add progressive blur along the bottom of the screen. Preserve the phone-only presentation, profile, real geography, Allo typography and restrained road hierarchy.

**Superseded:** the expanding map card and chevron, light glass surfaces, light street palette and zoom-dependent text inversion. Earlier palette and dropdown entries above remain historical context.

**Implementation:** colored navy/teal globe transitions to muted charcoal streets; all labels remain pale with crisp dark halos. The switcher changes session scope while keeping one mounted map and preserving the camera. Radio-group keyboard selection supports arrows, Home and End. Friends remains empty until real shared data is integrated; no accounts or people are invented. The profile uses dark glass and its personal-map entry selects My Map and closes the panel. Graduated masked backdrop blur softens the bottom without intercepting map gestures; attribution remains readable above it.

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

## 2026-11-28 — Custom media tiles in the add chooser

**Confirmed latest user direction:** replace the colored MingCute option pills with distinct rounded-square media tiles. All four share a white frame, very thin dark inner border, soft shadow and slight static tilt. Photo contains preview artwork; Note is cropped into the top-left of paper with padded top/left edges and faint unreadable writing; Audio shows a waveform; Video uses a play symbol over a preview.

**Current boundary:** the user authorizes a sample cartoon image for the chooser. It is decorative UI artwork, not a memory. Apply these tiles only to Photos, Note, Audio and Video in the add menu. Keep existing full-width rows, 5%-white resting fills, 4px gaps, labels, selected state, gestures and no-hover rule. MingCute still supplies general actions such as plus and profile.

**Deferred:** reuse with actual user media on the map, overlapping piles/stacks, media editors and upload/save behavior. The tile visual system can be reused later without implementing those features now.

## 2026-11-28 — Split-view media creation and session placement

**Confirmed latest user direction:** implement creation states for Photos, Note, Audio and Video. The black lower pane becomes the editor while the upper map stays visible and **undimmed in every state**. Photos/video use a selectable demo library, preview and location confirmation. Notes get a writing field. Audio uses a large waveform with elapsed time and pause/stop controls. Use simple layouts, large rounded actions and minimal copy. A confirmed addition should float, spin in perspective and drop its framed tile onto the map.

**Superseded:** the chooser-only stopping point; blanket deferral of all editors and map artefacts; restriction of all sample content to chooser artwork; and coupling tray height to whole-map dimming/blur. The user now explicitly permits demo photo/video grids. Earlier entries remain historical decisions. Preserve the current shared tile design, pure-black exposed corners, subtle lower border, continuous tray drag, no-hover rule, map continuity and reduced motion. Stacking/piles remain deferred.

**Provisional implementation:** a local library of eight licensed stock photographs and three playable video clips, with source attribution in `assets/demo/README.md`. Their manifest locations are approximate demo metadata rather than extracted EXIF. The requested automatic-location concept is represented by a truthful proposed demo location; no device-library or EXIF integration is claimed. A real map centre target supports panning to correct placement before confirmation. The teammate can replace these examples with authentic content later.

**Provisional implementation:** note text stays local; audio uses an explicit Record action, browser microphone permission, `MediaRecorder`, live waveform, pause/resume, stop and recorded preview. Permission/API failures are shown honestly, without fabricated recording. Video trim changes the preview range and stored metadata only; it does not crop pixels, re-encode or export a new file.

**Provisional implementation:** confirmed additions become private session-only geographic tiles on Your Map. The shared tile frames content, with a short 3D spin/drop and a reduced-motion alternative. The map starts empty, Friends stays empty, and reload clears additions and audio. No backend uploads, durable saving, accounts, sharing, background geolocation or original-date editing are added. A session addition timestamp must not be presented as an original experience date.

**Engineering boundary:** keep native modules and the persistent MapLibre instance. Creation stage work, the audio recorder, demo manifest and memory placement layer have separate responsibilities. Shared product/data contracts for mixed media, dates, privacy and multiple maps remain future requirements. This decision records the current implementation direction; it does not claim completed browser, microphone or end-to-end verification.

## 2026-11-28 — Teammate profile and glass integration

**Merged teammate direction:** retain subtle liquid-glass gloss without bright highlights, use **My Map / Friends**, and preserve the fuller profile card with an editable photo preview, neutral name/username placeholders, Friends and Account sections. The card no longer navigates to the map. In-card views provide Add friends, requests, friend management, email, phone and password forms; Back/Escape returns through that view stack. The former Private by default tag is removed. The latest no-hover requirement still applies.

**Prototype limits:** friend screens have no account service and show honest empty results. An explicit local file picker supplies a session-only profile-photo preview; email/phone values stay in memory only. Password validation does not update or store a password. These screens coexist with the creation flows above and do not implement authentication, sharing or persistent accounts.

## 2026-11-28 — Creation refinement and authentic demo content

**Confirmed:** smaller creation titles, icon-only Back and no Cancel; softly blurred/faded gallery scroll boundaries without rounded clipping; plain video duration text over a local blur; a smoother red Voice Memos-style recording history with a fixed centre cursor and grey future area. Actual amplitude drives the timeline; no pitch detector is implied. Submission should be slower and more dimensional, rising large toward the viewer before dropping to the map with temporary dimming and subtle landing particles. The implemented normal-motion celebration takes about 2.7 seconds; reduced motion is a short fade.

**Requested content change, explicitly deferred by the user:** replace stock with Eshan’s authentic photos and collected media once he fixes the missing source. A repo/branch/Markdown search and nearby CLAUDE.md search found no source or link; the user said to skip this for now. Keep the stock library identified as stock. Do not invent personal content or locations.

## 2026-11-28 — Location selection, editable dates and continuous placement

**Confirmed latest direction:** provide substantially more photos to scroll, then make the sequence media → Location → Choose location → final review → Add memory. Final review shows content, place and an editable experience date. The clear upper map accepts pan gestures during Location and locks them during final review; Back/Edit location reopens placement. A white dot with a white pill/black place name replaces the image draft marker. Confirmed map memories still use content tiles.

**Provisional implementation:** 32 distinct licensed stock photos plus the existing three clips, with illustrative `experienceDate`/`dateSource: 'demo'` metadata. User edits mark the date as user supplied; `addedAt` separately records session addition time. No EXIF detection is implied. Eshan’s authentic-media replacement remains deferred under the previous user instruction.

**Provisional implementation:** Photon public OpenStreetMap-based search/reverse geocoding, with 700ms query debounce, throttled reverse lookup after map movement, cancellation/cache/timeout handling and a map-label fallback. Queries and chosen coordinates go to Photon; media and note content remain local. Credit stays with existing map attribution. This is not device geolocation or a backend memory upload.

**Superseded motion:** replace the 2.7-second central hold/turn/drop with one continuous approximately 1.5-second arc and spring settling, without a spin or held pose. Reduced motion removes travel. Audio now uses thick rounded red capsules of real amplitude history with a time ruler and tactile controls. Gallery viewport clipping and solid-backed fades prevent image leakage into fixed chrome. Preserve no-hover behavior and minimal copy.

This entry records the implementation direction; new end-to-end verification is tracked separately. Earlier decisions remain historical context.

## Open alignment register

| Question | Current proposal or study | Status / next evidence |
| --- | --- | --- |
| Product name and branding | Rekindle project label only | Open — team direction |
| Final palette and typography | Dark UI/map; glass controls; Allo Medium; colorful globe/charcoal streets | Dark direction and typeface confirmed; detailed refinement remains open |
| Creation entry | Bottom glass plus pill opens lifted-map chooser | Confirmed direction; implementation subject to visual review |
| Creation tray layout | Clear map above media → Location → final review/date; four types | Sequence confirmed; review map locks after location selection |
| Media source and save behavior | 32 demo photos, three clips, real local audio, private session markers | Prototype choice; EXIF/device import and durable upload/storage remain open |
| Video editing | Start/end preview range over original clip | Prototype choice; re-encoding/cropping/export deferred |
| Friend discovery/invitations | Profile search/request/list screens with honest empty states | Backend and actual invitations remain open |
| Organization within Friends | My Map / Friends switcher confirmed; Friends currently empty | Open — evaluate authentic people/group collections and permissions |
| Surrounding memories during timeline | Timeline deferred; choose context behaviour later | Open — compare faint context |
| Camera on distant same-day locations | Real geographic flyTo available; multi-location bounds policy open | Open — map SDK fit-bounds experiment |
| Empty-day timeline behaviour | Timeline deferred; behaviour remains open | Open — test continuity |
| Fast month/year navigation | Timeline deferred; compare date jump/momentum | Open — compare momentum/acceleration |
| Chronological connections | No route lines | Open — avoid implying verified travel |
| Clustering and zoom thresholds | Session geographic tiles exist; piles and clustering deferred | Open — evaluate authentic dense data and overlap |
| Frontend framework | Native JS shell with MapLibre; final framework still open | Open — collaborative stack selection |
| Mapping library | MapLibre + OpenFreeMap/Mapzen relief implemented | Selected for current foundation — review production service needs |
| Shared backend/auth | No active persistence adapter | Open — evaluate cross-device needs |
| Responsive desktop product | Phone only; no outside UI | Open — desktop product design |
| Responsibility split | Clear module boundaries, no named owners | Open — four-person team alignment |

Suggested next order: verify and review the four creation flows, integrate authentic team media, agree the original-date/media/access model, evaluate tile overlap and timeline behavior, then select shared persistence if needed. Record decisions here as the team makes them.
