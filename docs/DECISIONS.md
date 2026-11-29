# Decision log

Use statuses **confirmed requirement**, **provisional implementation**, **proposal**, **open**, and **superseded**. Log significant changes chronologically with rationale and affected files. A working prototype choice does not automatically resolve an open product question. Earlier entries are historical; the latest confirmed contract and the current alignment register supersede conflicting placement, timeline, camera and decoration notes.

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

## 2026-11-28 — Demo build: real trip, miniatures, timeline flights

**Confirmed user direction:** the demo is one real person's last few weeks: Toronto → Waterloo → Barcelona → New Delhi, using authentic team photos, videos, voice memos and journal entries. It supersedes the "map foundation only" boundary. Build details are in [CLAUDE.md](../CLAUDE.md), which owns build questions; `docs/` keep product and interaction authority.

**Confirmed (closes "Frontend framework"):** stay on dependency-free vanilla ES modules with MapLibre as the only runtime dependency. No React/Vite. Rationale: four people, one afternoon, an already-working shell; no build step to break on deploy.

**Confirmed (closes "Mapping library"):** MapLibre GL JS 6.20.0 (npm-pinned, vendored into ignored `assets/vendor/` at dev/build time) with the tracked `assets/map-style.json` on OpenFreeMap + Mapzen relief. This supersedes CLAUDE.md v2's "MapLibre v5, committed `vendor/`, Positron style" note, which predated the globe style.

**Confirmed (supersedes "Chronological connections: no route lines" for this case only):** when the timeline moves to a day in a different city, the camera pulls out to the globe and a small plane flies a great-circle arc between the two cities. The trip was real and the user explicitly asked for it, so this doesn't imply invented travel. Arcs connect **cities only**, never street-level routes, and fade after the flight. Reduced motion skips the flight.

**Confirmed:** AI-generated architectural miniatures of each visited building are a core visual (style reference: Peng Zheng's SoMa apartment tour). They are deliberate content the user asked for, not filler, and are logged in the SCOPE AI-use disclosure. Real memory media is never AI-generated.

**Implementation decision: miniatures are pre-rendered 2D sprites (near-frontal 3/4 view, matching the Peng Zheng reference) in MapLibre HTML markers, not real-time 3D.** We rejected glTF + three.js custom layers: a heavy dependency, fiddly globe camera sync, unreliable image-to-3D output and mobile cost. We rejected `fill-extrusion`: it can't show facades or signage. We rejected symbol-layer sprites because of weaker tap, focus and animation affordances. With about 14 places, HTML markers give real buttons (keyboard, names), CSS stacking and reduced-motion control at trivial DOM cost. Markers are camera-facing billboards anchored at their base and hidden on the far side of the globe. Format: transparent WebP at 240/480/720 px (srcset 1×/2×/3×), like the reference, in a `day` variant plus optional relit `night`/`golden` variants. Generated by `npm run render` (`scripts/render-miniatures.mjs`, OpenAI `gpt-image-2.5-sunburst` image edits from reference photos), with paths and provenance in `assets/renders/manifest.json`.

**Implementation decision (answers "Clustering and zoom thresholds" for the demo):** below about zoom 9, each city's places gather into one city stack (hero miniature in front, other renders and memory thumbnails fanned behind, count). Above it, individual place miniatures appear with up to three memory thumbnails peeking behind. Thresholds are provisional until tested on a phone.

**Implementation decision (answers "Camera on distant same-day locations"):** fit-bounds over the day's places with padding for top controls and timeline, max zoom about 15.5; pitch and bearing follow the zoom curve owned by the camera module. Empty days keep the camera still. Transitions are cancellable and never queued.

**Provisional:** hosting on Vercel (static `dist/`, preset "Other", Node 22+). Optional presenter-only live generation through a Vercel Function, with the key in Vercel env only. Status: open (CLAUDE.md §11).

**Consent:** photos showing friends' faces need those people's OK before the public QR demo (PRODUCT privacy rule).

## 2026-11-28 — Natural globe; miniatures are the only 3D

**Requested (team lead):** the earlier generic grey look was too "Apple". A pastel toy-town restyle with a grey fog of discovery was tried and **rejected** the same afternoon as too light, blinding and too grey to tell things apart. The isometric toy-city reference is a guide to the *feeling* only (rounded, soft, tactile), not to the palette.

**Implemented:** black space with stars (existing globe-view CSS) and a bright blue atmospheric rim (`sky` in `assets/map-style.json`). Green land, blue water and distinct mid-tones at every zoom: deeper green parks and woods, sage building footprints, cream minor roads, gold secondary roads, orange main roads, with rounded line caps and joins. Labels are white with a dark green halo. Relief and hillshade stay. **The generic `buildings-3d` extrusion layer is removed.** Visited places stand out because their AI miniature is the only thing standing up off the map. No fog-of-discovery layer.

**Provisional:** exact tones. Tune on a phone in daylight and on the projector.

**Real-time sunlight (requested):** `src/sun.js` computes the real subsolar point each minute. It points MapLibre's map-anchored `light` at it, so the atmosphere glow sits on the actually-sunlit limb, and it shades the night hemisphere with soft twilight bands (globe/region zoom only; gone by zoom ~6.5 so city maps stay readable). Viewers see the sun as it is at the moment they open the map, not the time the memories were made.

**Update (team lead):** generic 3D buildings stay at street zoom, lit by the real sun. Shadows were softened: light intensity 0.2 (the darkest wall is about 80 % brightness), no vertical gradient, and buildings a brighter off-white (`#f7f8f4`). `sun.js` keeps each style's light colour and intensity and only aims the light, so a dark-mode style controls its own look.
From zoom 10 inward the light is aimed from the real sun's compass direction over the map centre, but kept within 35° of overhead, so roofs always stay the lightest face and walls follow the sun's side. Zoomed out, it lights the globe's atmosphere instead.

## 2026-11-28 — Dark mode, map switcher and progressive blur

**Confirmed latest user direction:** use dark mode for both the interface and map. Replace the expanding My Map dropdown with a permanent **My Map / Friends** segmented switcher. Add progressive blur along the bottom of the screen. Preserve the phone-only presentation, profile, real geography, Allo typography and restrained road hierarchy.

**Superseded:** the expanding map card and chevron, light glass surfaces, light street palette and zoom-dependent text inversion. Earlier palette and dropdown entries above remain historical context.

**Implementation:** colored navy/teal globe transitions to muted charcoal streets; all labels remain pale with crisp dark halos. The switcher changes session scope while keeping one mounted map and preserving the camera. Radio-group keyboard selection supports arrows, Home and End. Friends remains empty until real shared data is integrated; no accounts or people are invented. The profile uses dark glass and its personal-map entry selects My Map and closes the panel. Graduated masked backdrop blur softens the bottom without intercepting map gestures; attribution remains readable above it.

**Workflow direction:** the user explicitly requested the localhost preview remain running for map testing. Keep completed revisions pushed to the existing GitHub repository under their earlier authorization.

## 2026-11-28 — Day/night globes, area names only, plain building boxes

**Confirmed user direction** (from merging Raghav's dark-mode commit with the local natural restyle):
- **Two globes by time of day.** Day uses the natural style (`assets/map-style.json`). Night uses Raghav's dark design (`assets/map-style-night.json`), which Raghav keeps developing. Raghav's dark UI, Your Map / Friends switcher and bottom blur are kept as they are.
- **Nostalgia, not navigation.** No street names. Show area names (countries, cities, neighbourhoods) when zoomed out.
- **Plain 3D boxes.** At street zoom, every building is a plain, detail-free 3D box, like untextured Apple Maps. This reinstates extrusions and supersedes "miniatures are the only 3D" in the entry above. Visited places are the only detailed buildings: larger, stronger and more defined, as their miniatures.
- **Space backdrop.** When zoomed out, an atmospheric gradient glows out from the Earth and a few scattered stars twinkle. Under reduced motion the stars stay still.

**Status:** both style files are in the repo, and the star/glow backdrop is in CSS. Time-of-day switching, removing street labels and restoring the boxes are pending in the map owner's session.

**Open:** does "night" follow the viewer's clock, or the local time at the place in view? The reference site picks each render's lighting from the sun position at the place.


## 2026-11-28 — Zoom-driven isometric tilt; building boxes stay

- **Confirmed (user):** generic buildings stay as plain 3D boxes at street zoom. Session 88 owns `assets/map-style.json` from now on.
- **Confirmed (user):** the view is tied to zoom. It is top-down on the globe up to z8, then tilts gradually as you zoom in, reaching an isometric view at z18 (≈ four buildings across the phone): 40° pitch plus a 45° turn. Zooming out always returns to top-down. The curve is `pitchForZoom`/`bearingForZoom` in `src/camera.js`, applied in `src/tilt.js`. Scroll zoom moves along the curve as you zoom; pinch, double-tap and keyboard zoom ease onto it when the gesture ends. A rotation set by hand is kept, because the 45° turn is added on top of it. Camera moves that need a different pitch pass `{ autoTilt: true }` as eventData.
- **Building shading:** three distinct greys: roof lightest, sun-facing wall mid, shaded wall darkest with a vertical gradient (style light intensity 0.5, buildings `#f4f5f1`). The light's direction follows the real sun (`src/sun.js`). Proposed: cap the sun's angle from overhead at street zoom so roofs stay the lightest face (pending with the sun.js owner).

## 2026-11-28 — Visited buildings replace their box

- **Confirmed (user):** at a visited place, the miniature replaces that building's plain grey box. `src/footprints.js` filters any building polygon within 3 m of a place out of `buildings-3d` (keeping the `hide_3d` clause) and measures the footprint from the tiles.
- At street zoom the miniature is drawn at the footprint's real size (×1.3 for the isometric view), with its base dropped forward by half the footprint depth so it fills the lot. Zoomed out, it never shrinks below the icon size (34 px at z9 → 72 px at z15), so it stands out more than the surrounding boxes.
- Limit: a place coordinate outside its building polygon hides nothing and falls back to a 24 m size. Coordinates marked `verified` in `src/places.js` sit inside their footprint (checked for 8 Glen Baillie: 27 m).

## 2026-11-28 — Cartoon city at street zoom

- **Confirmed (user):** green land under the buildings made street zoom hard to read. The globe keeps its natural green/blue look, but from zoom ~12–14 the ground fades to pale city blocks (parks, grass and woods stay green; water brighter blue). The new look is cartoon-like but minimal, following the user's reference photo.
- Roads are `#A0B1C7` at real width (minor 7 m, secondary 11 m, primary 15 m, motorway 18 m; alleys 4.5 m). Sidewalks are `#DACDBF`, 3 m wide on each side, with a darker curb band `#B3A48F` for depth (`road_sidewalk`, `road_curb`). Yellow dashed centre lines from z15 on two-way streets (`road_centre_line`), and zebra crosswalks on every leg of junctions of three or more streets. There are still no street names.
- Generic buildings stay plain boxes with **no windows** (user, 2026-11-28: windows on every building threw the look off; the earlier window panes were removed).
- ~~Trees~~ **Removed (user, 2026-11-28: "slop")** along with lampposts and crosswalks; roads, sidewalks, curbs and centre lines stay. Previously — trees (from z15.5): round canopies of 1–4 balls or one tall ellipsoid, green `#6FB35A` or (about 35%) orange `#F0973C`, each ball shaded all round and slightly varied in tone, on a thin `#4E5A76` trunk. Street trees sit in rows in the middle of the sidewalk of real streets (not alleys); others are scattered in parks; never inside buildings. Canopies are a custom WebGL layer (`src/trees.js`, sphere impostors sharing the 3D depth buffer, so buildings hide trees behind them) because MapLibre extrusions can't be round. They sway gently; the sway is off with reduced motion.
- Lampposts: every ~14–26 m along the curb, with an arm over the road. The lit faces are `#8499C0`; the shaded faces come out near `#4E5A76` (MapLibre's own lighting, so approximate); the ground shadow is exactly `#2E3550` and points away from the real sun.
- Not yet done: the night style (`assets/map-style-night.json`) hasn't had the same treatment.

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

## 2026-11-28 — Visited buildings as rendered 3D models

- **Confirmed (user):** the floating billboard at street zoom looked like an emoji on top of the place. Instead, zooming into a visited place shows a rendered 3D building in place of its grey box, with exactly the box's footprint and height. You see the rendered roof from above, the front entrance on the side facing the street, and the back door on the opposite side as you rotate.
- `src/landmarks.js`: custom WebGL layer (MapLibre extrusions can only be one flat colour). Footprint and height come from the same vector-tile building; the front wall is the one facing the nearest road, and the back wall is the one most opposite it. Textures are painted per place from `src/landmark-styles.js`: front façade (doors, porch or storefront, sign, windows), back façade (back door, meter box), repeating side walls and a roof (ridge and chimney for houses; parapet, HVAC, skylight and vent for flat roofs). The model rises with the boxes from z14 and is lit by the same real sun (`src/sun.js`).
- At z15+ the billboard image hides for modelled places, but its button stays for tapping and keyboard focus. Below that, the larger billboard still stands out. Places without a building polygon at their coordinate (the park, the Quadriga monument, unverified coordinates) keep the billboard.
- Open: AI-rendered façade/roof images (the render pipeline could produce orthographic front/back/roof textures) could replace the painted ones; coordinates for most places still need verification so each lands inside its building.

## 2026-11-28 — Visited buildings grow when zoomed out; globe stays north-up

- **Confirmed (user):** no billboard/emoji. A visited place is always its 3D building (a stand-in block until the real footprint's tiles load), from city zoom (z9) to street zoom. Zooming out, it grows (`landmarkScale`: never smaller than ~64 px on screen, true size from about z18) and displaces the grey boxes around it (`displacementRadius`, a zoom-stepped filter on `buildings-3d` and `building`) so it stands alone. The layer uses MapLibre's projection prelude so it stays on the map through the globe ↔ flat transition.
- **Confirmed (user):** the Earth stays right side up. A hand-set rotation fades out between z14 and z10, and rotation gestures are disabled at z10 and below.
- **Confirmed (user):** render the entire building. `npm run render:buildings` (`scripts/render-buildings.mjs`) renders front, back, side and roof textures per place with the OpenAI image API (references from `work/references/<id>/`, front render reused for consistency), writing `assets/renders/<id>/facade-*.webp` and `facades` in the manifest. `src/landmarks.js` uses them automatically; until then it uses the painted textures. Needs an API key and exterior reference photos without faces.
- Removed: generic-building windows, trees, lampposts and crosswalks.

## 2026-11-28 — The miniature *is* the building; modest growth; fade at z12–13

- **Confirmed (user):** the painted façades looked bad. A place's cartoon miniature (the "emoji" render in `assets/renders/<id>/day.*`) now textures its 3D building: the art fills the front wall, a mirrored and slightly darker copy the back, the sides take the art's dominant wall colour, and the roof the place's roof colour. AI façades (`npm run render:buildings`) still win when present; painted textures remain only for places with neither.
- **Confirmed (user):** buildings shouldn't get that big. Growth is modest (at least ~30 px wide, at most 3× real size) and capped per building so it stays within 40% of the gap to the nearest other visited place, so buildings never overlap.
- **Confirmed (user):** zooming out, as the pale city ground turns green (z13 → z12), the building fades out and the miniature billboard fades in; below z9 the miniatures gather into city stacks as before.

## 2026-11-28 — Pre-generated AI miniature renders replace the 3D box models

- **Confirmed (user spec):** every place gets one consistent miniature render (isometric 3/4, matte hand-built model, small square base, soft studio light, transparent background) generated ahead of time from its reference photo by `npm run render` and committed. The site only loads static images. Style per the user's references: pastel/flat colours with smooth gradients and soft Blender-like shading, simplified, not photoreal.
- `src/places.js` is the single place list, with `render`, `renderSource`, `renderTextOnly` and `renderDetails`. `scripts/render.mjs` supersedes `render-miniatures.mjs` and `miniatures.json` (left in place for its owner; `npm run render:legacy`).
- Markers (and the future detail tray) read `place.render`, falling back to the placeholder. The textured 3D box layer (`landmarks.js`), its painted styles and `render-buildings.mjs` were removed.
- **Team conflict (open):** Raghav's 13:48 commit removed building icons/city stacks and kept static windows, lampposts and crosswalks; Ishan later asked to remove those details and to show AI renders on the map. Merged resolution: details removed; a place's miniature marker (and the grey-box replacement under it) appears only once its committed render exists, so no placeholder icons show meanwhile. Team to confirm.
- Open: an OpenAI key in a gitignored `.env`; exterior reference photos without people for the 11 places whose memory photo is an interior, food or people shot; the hero render approval (`--approve=sagrada-familia`); the zoom-out presentation (user to share a reference).

## 2026-11-28 — Live location sharing (supersedes a non-negotiable rule)

**User direction:** add live location sharing like Find My / Life360: your profile photo and friends' photos on the map at their locations, a live pulse, a tap callout with last-updated time, a bottom sheet with location, last update and sharing status, and a switch to turn your own sharing on or off.

**Choices confirmed by the user when asked:**
- *Sharing model:* full Find My / Life360 style, explicitly overriding the earlier rule "No background tracking or live-location broadcasting". AGENTS.md was updated. Sharing remains friend-only and switchable; it is never public.
- *Friends:* labelled demo friends from one fixture (`src/demo-friends.js`), each tagged "Demo" in the UI, until real accounts exist. This is a deliberate exception to "do not invent people".
- *Your position:* simulated at a fixed public spot in downtown Toronto. The browser is never asked for device location.

**Team review needed:** the privacy model for real sharing (consent, who sees what, retention, background updates) is not designed yet and should be agreed before any real location data is used.

## 2026-11-28 — Location selection, editable dates and continuous placement

**Confirmed latest direction:** provide substantially more photos to scroll, then make the sequence media → Location → Choose location → final review → Add memory. Final review shows content, place and an editable experience date. The clear upper map accepts pan gestures during Location and locks them during final review; Back/Edit location reopens placement. A white dot with a white pill/black place name replaces the image draft marker. Confirmed map memories still use content tiles.

**Provisional implementation:** 32 distinct licensed stock photos plus the existing three clips, with illustrative `experienceDate`/`dateSource: 'demo'` metadata. User edits mark the date as user supplied; `addedAt` separately records session addition time. No EXIF detection is implied. Eshan’s authentic-media replacement remains deferred under the previous user instruction.

**Provisional implementation:** Photon public OpenStreetMap-based search/reverse geocoding, with 700ms query debounce, throttled reverse lookup after map movement, cancellation/cache/timeout handling and a map-label fallback. Queries and chosen coordinates go to Photon; media and note content remain local. Credit stays with existing map attribution. This is not device geolocation or a backend memory upload.

**Superseded motion:** replace the 2.7-second central hold/turn/drop with one continuous approximately 1.5-second arc and spring settling, without a spin or held pose. Reduced motion removes travel. Audio now uses thick rounded red capsules of real amplitude history with a time ruler and tactile controls. Gallery viewport clipping and solid-backed fades prevent image leakage into fixed chrome. Preserve no-hover behavior and minimal copy.

This entry records the implementation direction; new end-to-end verification is tracked separately. Earlier decisions remain historical context.

## 2026-11-28 — Team map merge and authentic-first creation library

**Merged direction:** retain the team’s natural globe/cartoon city, real-time sunlight, sky, automatic zoom tilt, place miniatures and city grouping alongside the latest Location/date creation sequence and no-hover UI. `src/places.js` remains the City/Place registry; Photon moves to `src/geocoder.js` to avoid a name collision. Existing building-detail/timeline/plane-flight plans are not claims of completed screens.

**Content now available:** authentic team files in `assets/memories/`, mapped in `CLAUDE.md`, supersede the earlier missing-source/deferred-import status. The gallery presents 12 authentic photos/two videos before the 32 supplemental stock photos/three clips. Authentic dates were not supplied: show Add date and disable Add memory until a date is entered. Do not invent dates or copy stock metadata onto authentic memories. Notes/audio created now may default to today; `addedAt` stays separate.

**Boundary:** static place markers and session-created memory tiles coexist. Only the latter disappear on reload. There is no backend sharing or durable saving. Combined map/creation/media verification is required after the merge; prior branch results do not establish it.

## 2026-11-28 — Automatic dates and the populated personal map

**Confirmed latest user direction:** use a photo’s available capture-date metadata automatically; when it is missing, default to the current local upload/add day. Keep the date editable and remove the Add date prerequisite. Mark the fallback `dateSource: 'upload-day'`; it is not evidence of the original historical date. Preserve `experienceDate` separately from `addedAt`. This supersedes the earlier unknown-date gate, whose decision remains historical above.

**Confirmed default content:** show all 14 authentic team media assets on the private personal map at their team-assigned coordinates, then let the user add new memories. Do not seed supplemental stock or invent a collection. These authentic fixtures restore on reload; new session additions and recordings clear. The static miniature/place layer remains separate.

Metadata extraction and the populated-map behavior require combined verification; do not imply device-library access, automatic GPS extraction, persistent saving or sharing.

## 2026-11-28 — People locations belong only in Friends

**Confirmed latest user direction:** My Map must not show people’s locations. Keep personal memories and places there; restrict the teammate’s Find My-style location feature to Friends. This includes friend/self avatars, clusters, callouts and sheets. Returning to My Map closes any open location sheet, and creation’s personal-scope transition keeps the layer hidden throughout creation.

**Preserved:** the labelled demo friend-location fixtures and their existing interactions in Friends. This is a scope clarification, not removal of the feature or a claim of real location sharing/backend access.

## 2026-11-28 — Remove building icons and decorative trees

**Confirmed latest user direction:** remove the building icons and trees that add visual clutter and runtime cost. App startup no longer installs the miniature-marker/city-building-stack layer or its footprint replacement. Tree generation, custom WebGL rendering, sway and the tree-specific continuous repaint loop are removed. Preserve actual MapLibre 3D buildings and static windows, lampposts and crosswalks.

**Preserved:** all 14 authentic photo/video fixtures and new session memories remain geographic media tiles, visible at all zooms. Retain legacy source/render assets and provenance without describing them as loaded features. This change does not remove media or restore an empty personal map. No measured frame-rate improvement is claimed without profiling.

## 2026-11-28 — Active-day timeline and memory detail

**Confirmed latest user direction:** the timeline is visible beside a circular bottom-right plus button. A fixed long gold/yellow stem selects the current date, labelled above it. The rail fades and progressively blurs toward the plus button. All is the initial state and rightmost endpoint; scrubbing left from All enters recent active days. A larger white Go back to All button with black text and a filled MingCute undo icon appears while filtering; the timeline backdrop is darker for contrast.

Select only dates containing memories. Represent missing spans as compact, nonselectable dots/short stems rather than individual empty-day stops. Remove visible gap wording and retain duration in accessible descriptions. Show exactly the chosen day’s records; do not accumulate earlier memories or leave other dates dimmed. This supersedes the earlier empty-day/quiet-day and dimming proposals, which remain historical above. Direct scrubbing, restrained momentum/snap, wheel and keyboard alternatives must agree. Update the camera once after settling; interrupt previous movement and never queue flights. Preserve globe-scale zoom below 6 instead of forcing street detail. Globe sunlight follows scrub position reversibly through an art-directed phase, and All restores real-time light; this does not reconstruct astronomical conditions at a memory’s capture time.

Tap details expose photo, readable note, audio or video with place/date and explicit playback. Dismiss detail and stop playback on scope/date changes or creation. Full editing/deletion and durable storage remain deferred.

**Demo content:** preserve all 14 authentic assets and their metadata/upload-day dates. Add eight visibly supplemental annotation fixtures: six authored sample notes and two synthetic system-voice memos. Their dates are scenario values (`dateSource: 'demo'`); they are not Eshan’s historical writing, recordings or travel evidence. Audio provenance/transcripts are retained in `assets/demo/audio/README.md`. Stock gallery photos/videos remain unseeded.

## 2026-11-28 — Accented friend pins and personal blue location dot

**Confirmed latest user direction:** animate memories out and people into Friends. Use dark filled person-icon avatars with individual accents, a smoothly rounded pointer tail, and horizontal avatar rows when people cluster. Large groups show an overflow count for remaining members instead of replacing everyone with one numeric circle.

My Map now includes a blue self-location dot with a white border and gentle ripple, superseding the earlier absolute ban on location indicators there. Person-avatar pins, clusters, callouts and people sheets remain Friends-only. The self position remains the existing fixed simulated public location; this change does not request device geolocation or implement tracking/sharing. Reduced motion removes animated travel/ripples.

## 2026-11-28 — Continuous daily location history and stable map scale

**Latest user direction supersedes active-day skipping:** keep every calendar day/time in the ruler, including days without memories. Memory filtering still shows the selected experience day only. Dots/short stems stay quiet with no gap wording. The darker backdrop, gold stem, larger white/black Go back to All action and filled MingCute undo remain.

**Explicitly fictional history:** deterministic public-place stays and travel cover August 12 through today, independent of authentic media. The sample trip uses Toronto → Barcelona (8 hours, arriving August 14) → Delhi (9 hours, arriving September 20) → Toronto (14 hours, October 4), then Waterloo for yesterday/today. Overnight dwell and three ordinary daily public-place visits keep the position defined when no memory exists. UTC epochs and approximate coordinates are scenario data; the latest point is STC Waterloo, not a real GPS fix.

The historical blue dot and recent 72-hour trail follow continuous scrub time. Ground links are straight/geodesic connections between stops, not actual road routes; flights use great-circle arcs without a plane icon. All restores every memory/latest demo position and clears the trail. Keep provenance clear and never attach invented trip dates to authentic photos.

**Camera:** date changes pan only after settling, with native center-only easeTo preserving apparent magnification at every scale, including globe latitude compensation. Do not fit bounds, flyTo or dive to street level for timeline selection. New input interrupts old movement without a queue. Art-directed reversible globe lighting remains scrub-linked; All restores real-time sun, not historical astronomical reconstruction.

## 2026-11-28 — Final control layout, tick morphing and continuous travel

**Confirmed latest palette:** default to the dark assets/map-style-night.json to match the app. The natural day asset remains optional, superseding its previous startup role. A dark wash extends from the very top behind the status bar. Hide country/global labels at globe zoom while retaining borders; keep local area labels at closer scales. The latest visual reference calls for saturated blue/green world geography blending gradually into dark slate streets, blue-grey buildings and teal parks; keep matching soft top/bottom blur/fades with a longer transition. Sun shading does not switch whole styles.

**Confirmed requirement:** the timeline spans the top below iOS chrome; profile, My Map / Friends and circular plus form the bottom row. Profile opens upward. The top ruler sits over a dark wash, with its date centred across the phone and a white reset pill below.

**Confirmed requirement:** the actual ruler marks morph taller/wider and from grey into gold near the centre, then return to grey as the next mark takes over. Remove the stationary gold overlay and never hide the selected tick. Keep every calendar day, exact-day memory filtering, All at the rightmost endpoint, input-driven motion and reduced-motion support. Incremental virtualization preserves visible mark identity.

**Confirmed requirement:** the camera follows the blue historical dot continuously while scrubbing. Use native center-only jumpTo tagged timelineFollow to preserve apparent magnification, including the SDK’s globe latitude compensation. Manual map input interrupts following; timeline movement must not fit bounds, fly out or force a street zoom. This supersedes the earlier settle-only pan.

**Implemented fixture contract:** walking/driving uses 44 offline-cached Valhalla pedestrian/auto routes over OpenStreetMap, with position measured along each polyline. Short public-place access connectors remain explicit, up to 69m in this cache; not every metre is independently road-validated. Cached travel durations are surrounded by stationary dwell. Flights retain 8/9/14-hour great-circle travel. The trail covers 72 hours. Real map geometry does not make the trip or timestamps authentic; no runtime routing, GPS or capture-date inference is added.

**Confirmed requirement / implementation:** overlapping memory tiles form tactile stacks. Tapping opens geographic space; coincident coordinates fan out at street zoom. Only a single tile opens content detail. Exact-day and scope visibility apply before grouping.

**Flight visualization:** the timeline’s great-circle flights now use raised ribbons and a blue dot in the existing MapLibre WebGL context. Altitude is exaggerated at globe scale for readability; neither path nor altitude is recorded flight telemetry. Preserve input-driven updates and no idle repaint loop. A separate plane-icon sequence remains deferred.

**Lighting implementation:** scrubbed dates drive one art-directed sun rotation per 11 days. Finite smooth retargeting and date-line-clipped spherical night caps prevent a persistent animation loop or broken polar/equinox shading. All restores actual current light. This remains visual time feedback, not historical astronomical reconstruction.

**Merged map boundary:** keep the globe north-up and retain base real 3D building boxes. The team merge removes src/city.js, src/trees.js and custom street decoration. Offline AI miniature generation remains available as tooling; the user’s removal of building icons still prohibits startup miniature markers and footprint replacement. Older rendering notes below/above are historical, not authorization to restore removed UI.

**Confirmed demo-date correction:** initial authentic media and supplemental annotation records receive fictional trip dates matching visited public places, with dateSource: demo and Demo date in detail. sourceExperienceDate/sourceDateSource preserve original resolved date provenance. Authentic media provenance remains team, and gallery metadata/upload-day handling does not change. Unknown 77 Mutual Street coordinates stay city-precision; scenario time does not establish its precise location. Never present this coherent demo trip as recovered capture history.

**Verification boundary:** these paragraphs record current requirements and implementation intent. Earlier test/browser records in SCOPE cover their named versions; record final combined verification separately.
## 2026-11-28 — Place view design pass (STC)

**Confirmed user direction:** design the screen that appears after selecting a place on the map, starting with the University of Waterloo Science Teaching Complex (STC). The user supplied a mockup: an isometric building above a rounded sheet titled with the experience count, a "Sort Recent" label and dated entry rows. This pass is **screens only**. Pin selection, transitions, row actions and animation are explicitly deferred. Photo, annotation and audio detail designs will be supplied by the user next.

**Confirmed answers:** use dark mode to match the app (the mockup's light grey is a wireframe). The building comes from the live 3D map, not an illustration. Leave the top of this screen empty while the user designs its buttons, so the switcher and profile are hidden here. Use the mockup's entry text as text-only fixtures. There are no photos or audio, so row thumbnails are omitted.

**Implementation:** the `?screen=place` URL is a design-preview switch, not navigation. The same map mounts tilted over STC, with camera padding framing it above the sheet. STC is drawn by the team's shared miniature layer (`src/markers.js`/`src/footprints.js`). The place view reuses the shared `stc-waterloo` entry from `src/places.js`. An earlier pale footprint highlight and building fade were removed at the merge because they duplicated that miniature. The sheet uses dark glass, 20px-radius rows, a muted date and a fading title truncation. The header count is derived from the data. The mockup's "12" and its duplicated Oct 14 row were treated as filler, so three distinct entries are shown. "Sort Recent" is a static label; entries are ordered by experience date, newest first.

**Proposal accepted by the user — folder per screen:** new screens live in their own folder under `src/`, starting with `src/place/`. Existing flat files are not reorganised. The place module touches shared code only through two lines in `src/app.js`, an import and `initPlacePreview(...)`/`attach(memoryMap)`, plus a syntax-check entry in `package.json`. Future photo, annotation and audio detail screens are expected to join `src/place/` or sibling folders.

**User request:** add a back button to return from the place preview to the default page. It is a top-left glass circle that mirrors the profile button and is a plain link to `/`. This supersedes "leave the top empty" for the left side only; the remaining top-bar design is still the user's.

**User direction — wire the STC tap:** tapping the STC miniature on the map opens the place view. Implemented through the markers' existing `onSelect` hook. Only places with entries open it; others keep the default fly-in. Back changed from a page-reload link to an in-place close that restores the previous camera. The camera jumps without animation; animated transitions remain deferred.

**User direction — entry page:** tapping a place-sheet row opens that experience, following the user's entry mockup: return arrow, centred date, building artwork, framed photo, time, play control and annotation. Dark, to match the place view.
- **Content:** Nov 28 uses the mockup's time (1:35 PM) and annotation ("Rekindle with The Redeem Team."). Its photo is the team's own STC photo already in the shared repo (`assets/memories/stc-waterloo/team.jpg`), a different shot from the mockup's, since that exact image was not supplied. The mockup's "(Insert rest of Annotation)" placeholder is not rendered.
- **Audio:** no entry has audio, so the play control is visible but inactive rather than playing anything.
- **Bug fix:** the place view clips the phone screen (`overflow: clip`) because focusing controls had scrolled the `overflow: hidden` screen container by about 116px.

**Merge adaptation — building icons removed upstream:** the team removed the miniature marker layer ("Remove building icons and decorative trees"), which the STC tap used. The place view now listens for taps on the real `buildings-3d` layer instead. A tap opens a place when the building's polygon contains that place's shared coordinate. This works on My Map only, since Friends now shows people's locations. Building artwork in the entry header still reads the retained `assets/renders/` manifest (placeholder for STC).

**User direction — tile-to-sheet transition:** tapping the STC photo tile on the map (chosen over the building or the entry photo when asked) opens the place view with simultaneous motion:
- the tile scales up;
- the sheet slides up from the bottom;
- the camera eases into the framing so the tile rises with it.

Closing reverses it. This supersedes "no animation yet" for this transition only; entry-page transitions remain deferred.

**User refinements — sheet header and entry transition:**
- **Sheet header:** "Sort Recent" becomes "Recent". The count and label move up (header top padding 30px → 18px) with colours unchanged.
- **Entry transition:** opening an entry expands the enlarged map photo tile into the entry page's photo frame (a temporary framed copy animated from the tile's rectangle and tilt to the frame). The other components blur and fade in.
- **Still deferred:** the reverse transition on Back.

**Final touch-ups to match the existing system:** the place sheet and entry page now reuse established project patterns rather than one-off styling.
- **Sheet:** the location sheet's material (8px inset, 38px radius, `#101317` gradient fill, inset highlight).
- **Text:** 18px Allo Medium headings, 13px `--muted` secondary text (dates, time, "Recent"), and rows with `#ffffff0b` fill and a hairline ring.
- **Header and back icons:** the creation composer's header (40px back, 16px centred title). The filled MingCute `left-fill` back icon replaces the mockup's curved arrow and the custom chevron, per the MingCute product-icon rule.
- **Alignment:** "You have N experiences here" and "Sort" are centre-aligned on one line and sit midway (8px) between the rounded row boxes' edges and the row text, on both sides, with more space above and below.
- **Content:** the Oct 20 entry is retitled "Watched "In this town" all class" at the user's request.

**User refinements — play control and spacing:**
- **Play control:** the triangle's centroid now sits at the button's exact centre (no optical nudge), and tapping toggles play ⇄ pause. This supersedes "visible but inactive". The toggle is visual only until a recording is attached; nothing plays and nothing autoplays.
- **Spacing:** the time/play row sits 8px under the photo, with 30px before the annotation.

**Merge adaptation — tappable tiles and memory viewer upstream:** map tiles are now buttons whose taps go to the team's memory viewer. In `app.js`'s `memoryLayer` `onSelect`, `placeView.selectMemory(memory)` claims taps on team tiles at places with entries (STC), on My Map only. Every other tile still opens the memory viewer. The place view hides the timeline and memory viewer while open, and enlarges the tile through its new inner `.media-tile`.

**User direction — every place, switching, glass rows:**
- **Every place:** any place with at least one personal map memory now opens a place view. `src/place/entries.js` builds entries from `memoryLayer.getMemories()`. Each entry takes its date from the memory's `experienceDate`, its title from `title`, the note's first line, or `alt`, and its image from the photo or video poster. Demo fixtures carry a "Demo" tag, and "Date unknown" shows when there is no date.
- **Fixture override:** STC keeps the user's hand-written fixtures. This also hides the team's `demo-note-designathon` from STC's list.
- **Count:** the heading is singular for one entry ("You have 1 experience here").
- **Switching:** tapping another place's tile (or building) while a place is open switches to it. The sheet stays up, its contents refresh with a short fade, the camera eases and the new tile enlarges. Restore still returns to the camera from before the first open.
- **Glass rows (since superseded by plain rows on a glass sheet):** entry rows used a liquid-glass treatment, with a translucent gradient fill, backdrop blur and saturation, a masked light-catching rim, a specular sheen and an inner top highlight. Pressing a row scales it slightly. Highlights stay restrained, per the team's subtle-gloss rule.
- **Date caveat:** team photos without capture metadata show the upload-day fallback date from `resolveMediaDate`, which is not their original date.
- **Memory viewer:** unplaced session memories still open the team's memory viewer.

**Design exploration (user idea, under review) — hovering print layout:** the entry page's top half holds the photo as a physical print.
- **The print:** a white-bordered card in a fixed 3D pose (perspective, rotateX 10°, rotateY −8°, rotateZ −2.5°), with layered shadows and a glossy sheen.
- **Hover motion:** a slow 6s float, with a ground shadow that tightens and fades as it rises over a faint floor light.
- **Bottom half:** time, play and the annotation (17px).
- **Transition:** the map-tile transition ends in the print's exact pose.
- **Motion and fallback:** reduced motion removes the float. Entries without a photo keep the text layout.

**User direction — handleable print and return transition:** the entry photo is a two-sided print the user can play with (`src/place/print.js`).
- **Turning:** drag turns it in 3D. A sideways flick spins it with inertia, capped at about one turn. The paper back shows only the place name and date.
- **Resizing and rotating:** pinch or scroll resizes it (0.7–1.8×). A two-finger twist rotates it.
- **Panning:** two-finger drag or Shift+drag pans it.
- **Flat:** it can always be laid flat with a double-tap, the small glass "Flat/Tilt" pill, or F/Enter. Flat keeps its current turns, so it never spins backwards.
- **Keyboard:** arrows turn, +/− resize, 0 restores the hovering pose. Reduced motion removes the float, flick spin and settle animation.
- **Return transition:** going back from an entry flies the print, from whatever pose it was left in, back down into its map tile while the page chrome blurs out and the backdrop clears to reveal the list. Entries without a matching tile sink and blur out instead.

**User direction — quieter Flat pill and a pitch voice line:**
- **Flat pill:** appears only once the photo has been moved, and hides again when it returns to its original hovering pose.
- **Meta row:** now reads play (left) · voice line (middle) · time taken (right).
- **Voice line** (`src/place/voice.js`): plays the entry's real recording through a Web Audio analyser and estimates the voice's pitch each frame (normalised autocorrelation, 70–450 Hz, first peak within 90% of the strongest to avoid octave errors). It draws a smooth line that scrolls left, rising with higher pitch and falling with lower, and settles flat in silence.
- **Supersedes:** the team note that "no pitch detector is implied". This is a real, simple pitch estimate for playback only, not for recording.
- **Without a recording** (e.g. STC): the line stays flat and dimmed, and the button is labelled "No voice memo yet". Its icon still toggles, but nothing plays.
- **Data and cleanup:** audio memories now carry `audio.src` into entries, so demo voice memos (Biidaasige Park, Quadriga de l'Aurora) actually play. Leaving an entry stops playback.

**User direction — photo-first stack previews; no Tilt pill when flat:**
- **Stack previews:** a map stack's preview layers (team code in `src/memory-layer.js`, `stackPreview`) now put photos on top, then video posters, then notes and voice memos. This keeps the order stable within each kind. A stack that contains a photo always shows the photo rather than a note or waveform tile. Stack grouping, counts and expansion are unchanged.
- **Flat pill:** hidden while the photo is flat. Double-tap or F/Enter still tilt it back.

**User direction — glass sheet, collapsible exit, "Sort":**
- **Glass sheet:** the entries sheet is liquid glass. It has a translucent dark pane (58% tint) with 30px backdrop blur and saturation, so the map shows through, plus a masked light-catching rim, a top highlight and a soft sheen. It sits over the team's map, which is dark again.
- **Collapse to exit:** a grabber at the top makes the sheet collapsible as another way out. The grabber and header follow the finger down, resisting upward pulls. Releasing past 110px, or flicking down, collapses the sheet and closes the place: the tile shrinks and the camera returns. Shorter drags spring back. Tapping the grabber or pressing Enter on it also collapses it.
- **"Sort":** "Recent" is renamed "Sort". It is still a static label; no sort behaviour exists yet.

**User direction — restore tile growth, no fan-out step, plain rows:**
- **Why growth stopped:** the team's memory stacks always group memories that share a place (e.g. STC's photo with its demo note). The single tile that used to grow was hidden inside a stack.
- **Same-place stacks:** these now open the place view directly through a new `onStackSelect` hook in `memory-layer.js`, skipping the fan-out. The stack itself grows (now 2.8×) and is centred over the place, with its count badge hidden. Stacks spanning several places keep the team's fan-out/zoom.
- **Team-file change:** stacks expose `data-memory-ids` and each preview tile's `data-memory-id`, so the place view can find the stack and fly the right photo into the entry.
- **Rows:** entry rows go back to a plain translucent fill with a hairline ring. Only the sheet behind them is liquid glass.
- **Header margins:** "You have N experiences here" and "Sort" measure 24px from the sheet's left and right edges respectively (8px inside the rows on both sides).

**User direction — synchronized, larger growth; darker rows:**
- **Shared clock:** the tile/stack growth now runs on the sheet's clock. It starts in the same frame the sheet begins rising, with the same 0.56s duration and curve. In the browser they measured within 0.01 progress of each other every frame.
- **How:** `place.js` drives it with the Web Animations API, not CSS transitions. A stack the map regroups mid-way is replaced by an element that continues from the same point, instead of jumping or replaying the team's pop-in. Closing shrinks it on the same clock as the sheet lowering.
- **Size:** growth increases from 2.4× to 2.8× ("zoom in a bit").
- **Rows:** entry rows are darker and near-solid (`rgba(9,11,14,.86)` with a hairline ring and a soft shadow) on the glass sheet.

**User direction — centre the enlarged photo; glass rows again:**
- **Centring target:** the visible front photo, not the pin or the stack's box, now ends centred in the open area above the sheet, at x 195 and y ≈ 238 (midway between the status bar at 59px and the sheet top at 416px). Camera padding top moves 40 → 59.
- **How:** the growth pose undoes two offsets. The first is the marker's lift above its point: 14px, plus half its height when bottom-anchored, read from the marker's own transform because the team's pins and stacks are bottom-anchored. The second is the stack's up-left card offset of 4px per card behind the front, scaled. The end pose is held inline by `place.js`. Measured at (195, 238) for STC's stack in the browser.
- **Rows:** entry rows are liquid glass again (rim, sheen, backdrop blur), on the glass sheet.

**Consistency pass after syncing 20 upstream commits:**
- **Shared glass:** the place sheet and entry rows now use the project's shared `.glass` material from `styles.css` (radial highlight, 22px blur with 1.5 saturation, inset edge highlights, masked rim), changing only the `--glass` tint. This replaces hand-written glass recipes that had drifted from the team's.
- **Demo tag:** the entry "Demo" tag now matches `.loc-demo-tag` exactly.
- **Already matching:** back buttons (MingCute `left-fill`, composer header pattern), type scale (16px headers, 13px `--muted` secondary text), and sheet shape and inset (location sheet).
- **Out of the way:** the place view hides the switcher, now at the bottom, and the timeline while open.

**Open:** sort options; whether rows gain thumbnails or media-type indicators once real media exists; the top-bar controls for this screen; whether other buildings fade or are hidden; sheet height and drag behaviour.

## 2026-11-28 — Bottom ruler, tap-to-All and coherent solar time

**Latest confirmed layout supersedes the earlier top ruler:** put the full-width timeline immediately above the bottom row of profile, My Map / Friends and circular plus. Remove Go back to All entirely. A tap/click on the ruler without dragging returns to its rightmost All endpoint; dragging still scrubs, and date-picker/wheel/keyboard navigation remains. All is a 4px white dot with a white label. Dated selections keep the actual long gold tick and gold label; continuous mark morphing and incremental DOM identity remain.

**Latest lighting requirement supersedes the eleven-day art direction:** use the astronomical subsolar position for the timestamp currently presented by the historical location dot. Follow that same presented dot with the camera. History seeking uses one finite movement-distance clock along actual cached roads/great circles, compresses stationary dwell during travel and eventually settles at the exact requested time/location. Trail tails and older segments fade within the 72-hour window. Continuous traversal of a day retains a westward rotation; jumping noon-to-noon shares nearly the same orientation. Fast/large jumps discard skipped full revolutions, while one bounded low-pass retargets without queued spins. The current implementation uses a 180°/s cap and reduced-motion bypass. Browser review found visible steps with twelve twilight caps at regional zoom, so the gradient now uses 48 caps across the same 15° twilight width, with one-eighth of the original six-band optical depth per cap and unchanged cumulative night darkness. No idle animation loop is added. All restores current sunlight. These are solar calculations for fictional trip timestamps, not verification of capture dates or actual travel.

**Verification boundary:** pure solar/geometry tests cover actual selected timestamps, seasons, 24-hour continuity, large jumps, reversals, reduced motion and twilight opacity. Combined browser checks remain separately recorded in SCOPE.

## 2026-11-28 — All as a deactivated state

**User direction:** All is the default, but it should not be a tick or a place on the ruler. The ruler rests with its centre tick deactivated and the label reading All. Tapping the timeline or starting to swipe activates the centre tick (it grows slightly and turns gold). Tapping again deactivates it and returns to All instead of snapping back to the start, so scroll progress is not lost. This supersedes "All is the rightmost endpoint / 4px white dot / tap returns to All". Follow-up the same day: returning to All must not move the map camera; ticks are uniform (no memory-count heights); when active they swell toward a large gold centre that balloons on activation, and when deactivated only the centre is slightly larger. The model still carries a trailing All stop internally; the ruler never scrolls onto it.

## 2026-11-28 — All returns to the right-end dot, with tap-to-jump and corner hints

**User direction (supersedes "All as a deactivated state"):** All is again its own dot at the far right of the timeline. Tapping the timeline on a date takes you to the All dot; tapping again jumps back to the date you were just on. Small arrows with "All" (top right) and the date (top left) indicate this. Kept from the intervening work: uniform ticks, the exponential swell, gold on any centred mark with release snapping to the nearest day, finger-following direction, bright stems with future dots, and the map camera staying still on returning to All. The activation balloon is gone with the deactivated state. Assumption: before any date is visited, a tap at All goes to the latest day.

## 2026-11-28 — Friend clusters: one photo, curved count and distance

- **Confirmed (user):** avatars are profile pictures (uploaded photo, person icon until then); the stick-figure experiment was removed and your own position is the blue dot again.
- **Confirmed (user):** zoomed out, friends who group together show as one friend's profile photo in a thin ring of their colour, with "N+ friends · X miles away" curved around the top (or "· with you" when the group includes you or is within 0.1 mile). Distance is from your current (demo) position to the group's centre, in miles with one decimal under 10. `src/cluster-label.js` holds the text logic (tested); `renderCluster` in `src/location.js` draws it. Clustering itself is unchanged.

## 2026-11-28 — The uploaded trip media drive My Map and the blue dot

- **Confirmed (user):** the 75 photos/videos uploaded in `Memories/` (gitignored originals) are map memories: resized copies in `assets/memories/trip/` with metadata stripped, records in `src/trip-media.js` (real capture time and GPS; items without GPS take the city implied by their time zone and the nearest GPS item in time, marked `locationPrecision: 'city'`).
- **Confirmed (user):** a scripted demo timeline (`src/trip-schedule.js`): today = Waterloo/STC only, the day before = Kinton Ramen, the 7 days before that = different parts of Toronto, Nov 11–18 = different places in India, Nov 5–10 = different places in Barcelona (relative to today). October Toronto media keep their real dates. Scheduled items have `dateSource: 'demo'` (shown as Demo date) and keep their real capture date in `sourceExperienceDate`/`capturedAt`.
- **Confirmed (user):** the blue dot follows the same media (`src/trip-history.js`): it stands where each memory is at its time, flies Toronto → Barcelona → India → Toronto, drives to Waterloo, and visits the registered places during the matching stay so place fixtures keep their positions. This replaces Raghav's fictional itinerary in `app.js` (`src/demo-location-history.js` is kept, unused). Movement between memories is interpolated, not a GPS trace.
- Consent: several photos show friends' faces; get their OK before the public QR demo.

## 2026-11-28 — The app's user is Ishan; friends are Raghav, Owen and Stephen

- **Confirmed (user):** the profile card is prefilled for Ishan Bhavsar (@ishanvb) with his photo (`src/profile.js`, `assets/profiles/`); the photo can still be changed or removed for the session.
- **Confirmed (user):** the demo friends Maya/Jordan/Priya/Sam are replaced by the team: Raghav, Owen and Stephen, with their own profile photos and a distinct ring colour each (you blue, Raghav orange, Owen green, Stephen purple). Manage friends lists them. This supersedes "do not invent people" for these three; they are real teammates who supplied their photos.
- All four are placed in Kitchener-Waterloo (you at STC, Raghav at Waterloo Park, Owen uptown Waterloo, Stephen Victoria Park, Kitchener). Their locations remain demo data (still tagged Demo); no real location sharing exists.
- Original photos stay in the gitignored `ProfilePick/`; committed copies are 400 px square crops with metadata stripped.

## 2026-11-28 — Friend clusters return to same-size mini-face circles (supersedes "one photo, curved count and distance")

**User direction:** restore the earlier friend-cluster design. A cluster is one circle exactly the size of a single person's 42px circle, holding miniature faces: two side by side, three in a triangle, four in a 2×2 square, and past four the fourth slot reads +N for everyone not pictured. The "N+ friends · X miles away" text from `src/cluster-label.js` remains as the cluster's accessible name rather than a curved visual label. The current tap behaviour is kept: tapping zooms to fit the group and fans out anyone still overlapping.

**Follow-up (user, 2026-11-29):** Friends uses Raghav's interactive shared timeline with friend histories and month arrows (the static-All Friends mode is retired), but friend clusters collapse whenever icons overlap on screen (46px), at any zoom, rather than only within 15 m. This supersedes the 15-metre grouping rule in the "Latest Friends timeline" contract.


## Open alignment register

| Question | Current proposal or study | Status / next evidence |
| --- | --- | --- |
| Product name and branding | Rekindle project label only | Open — team direction |
| Final palette and typography | Dark map default, optional natural day asset; dark glass UI; Allo Medium; quiet globe labels with borders | Latest dark-default direction confirmed; no automatic whole-style switching |
| Creation entry | Bottom-right circular glass plus shares the bottom row with profile/switcher; timeline sits immediately above it | Confirmed latest direction; implementation subject to visual review |
| Creation tray layout | Clear map above media → Location → final review/date; four types | Sequence confirmed; review map locks after location selection |
| Media source and save behavior | Initial 22 fixtures use labelled fictional trip dates with source provenance preserved; creation uses metadata/upload-day dates | Fixtures reload; additions remain session-only; device import/durable storage open |
| Video editing | Start/end preview range over original clip | Prototype choice; re-encoding/cropping/export deferred |
| Friend discovery/invitations | Profile search/request/list screens with honest empty states | Backend and actual invitations remain open |
| Organization within Friends | Labelled accented avatar pins/groups/sheets appear only in Friends; My Map has a synthetic current/historical blue dot | Scope confirmed; real GPS/sharing/backend permissions remain open |
| Surrounding memories during timeline | Hide all other days; exact experienceDate match only | Confirmed latest direction |
| Camera on distant same-day locations | Continuous center-only follow during scrubbing, preserving apparent magnification; manual map input interrupts; no fitBounds/flyTo | Confirmed latest direction |
| Empty-day timeline behaviour | Every day/time remains traversable with synthetic location history, including zero-memory days | Confirmed latest direction; replaces active-day skipping |
| Fast month/year navigation | Continuous pointer momentum/snap, wheel, keyboard and date jump; tap ruler to reset All, no reset button | Combined interaction verification separate |
| Chronological connections | Fictional 72-hour trail using cached OpenStreetMap/Valhalla ground polylines and raised great-circle flight ribbons; blue dot, no plane icon | Explicit demo data, not route inference or real GPS |
| Clustering and zoom thresholds | Building icons/city stacks removed; overlapping memory tiles form tactile stacks | Stack taps separate geographically; coincident tiles fan at street zoom |
| Frontend framework | Vanilla ES modules + MapLibre | Confirmed — Demo build |
| Mapping library | MapLibre 6.20 + OpenFreeMap/Mapzen relief, tracked style | Confirmed — Demo build |
| Preloaded places vs empty starting map | 14 authentic assets + eight explicit demo note/audio fixtures, plus session additions | Confirmed latest request; stock photos/videos remain gallery-only |
| Shared backend/auth | No active persistence adapter | Open — evaluate cross-device needs |
| Responsive desktop product | Phone only; no outside UI | Open — desktop product design |
| Responsibility split | Module owners listed in CLAUDE.md §3 | Names TODO |

Suggested next order: verify the timeline, memory detail, scope transitions and creation together; review stack/fan behavior, cached route following and long-range scrubbing before considering a separate plane-icon presentation. Shared persistence and accounts stay deferred. Record decisions here as the team makes them.

## 2026-11-28 — Actual interactive 3D buildings supersede flat miniature renders

**Confirmed latest user correction:** the intended output is real, stylistic 3D models for every imported demo building/place, revealed when tapping buildings. The earlier pasted WebP-only workflow and first-image approval gate are superseded. Do not generate more flat images as a substitute.

**Implementation:** fifteen distinct ceramic architectural mesh studies, exported as portable GLBs under `assets/models/`, share beveled plinths, matte pastel materials and studio lighting. The place view lazily loads one selected model, with drag/pinch/keyboard orbit and zoom, reset and explicit optional rotation. Labels, registered geographic footprints and photo/video memory tiles open the view; Back restores the persistent map camera. A named chooser and previous/next buttons reach all fifteen places, including the place without a media fixture. Memories remain below the model with explicit media playback; notes/audio can still open directly from the map. Friends and creation do not expose the personal building entry points.

**Fidelity boundary:** these are original procedural architectural interpretations based on the registry and available reference descriptions. Eleven exterior references are still absent; unseen sides, dimensions and some facade details are interpretive. This does not claim surveyed accuracy or photogrammetry. No team photo or personal data is uploaded to create the meshes. The browser needs no AI key or model service. The earlier unapproved image draft is not used.

The model geometry and portable assets are validated by round-trip glTF tests. Browser verification covers all fifteen loads, real rotation, building selection, memories and map return. Performance figures and real-device frame rates are not claimed.

## Latest direction — models replace real map buildings (2026-11-28)

The user rejected the separate sculpture stage, building chooser, previous/next controls, studio plinths and imposed yellow/orange pastel treatment. Those viewer files and UI are removed. `src/building-layer.js` draws GLB geometry inside the existing MapLibre canvas, projection and depth buffer; no second canvas or orbit-gallery UI is mounted. A memory at a verified modeled place eases the native map camera toward that building and hides memory cards while focused. Back/Escape restores the previous map. Places without a verified model keep their normal memory viewer. Preserve the concurrent timeline/travel work.

Exact dimensions come from the SAME OpenFreeMap vector-tile source as the map: `assets/models/footprints.geojson`, including all matched source building parts and their individual render_height/render_min_height. `src/building-footprint-model.js` generates geometry in metres, retaining polygon components, holes, source orientation and heights. There is no display-size multiplier. Photo-informed facade relief extends only centimetres from the source mass. Tile features sometimes group many unrelated buildings: `src/building-context.js` removes only the replaced polygon components and preserves the remaining components in a matching gray context layer; never filter away a whole grouped feature without restoring its unrelated components.

`assets/models/references.json` records research for all 15 places. Thirteen have verified source geometry. Biidaasige's individual play structures and Palm Green lack a matched source building polygon; no exact-size model is claimed or mounted there. Photos guide color, signage, glazing and characteristic forms, not invented geographic measurements. Source heights themselves can be approximate or disagree with real-world reference heights; matching map data is not a claim of surveying accuracy. No photographs with faces were uploaded for generation or newly committed.

Lighting follows the map's light direction, with subdued exterior materials, varied emissive window panes, opaque mullions, low-level facade occlusion and stronger interior emission on the dark map. Windows are illustrative, not live occupancy data. Apple Maps research used the public Canadian Detailed City Experience examples: https://www.apple.com/ca/newsroom/2022/03/apple-maps-delivers-new-beautifully-detailed-experiences-to-explore-canadian-cities/ . No proprietary Apple production pipeline or models are claimed.

Rebuild with `npm run models`; refresh source geometry explicitly with `node scripts/cache-building-footprints.mjs`. Runtime loads the checked-in models and makes no model-generation, geocoding or measurement requests. The normal map still loads map tiles.

### Performance and globe alignment (2026-11-28)

Use one native projection-aligned atmosphere instead of the detached CSS glow. Preserve colors, map detail and glass while eliminating redundant updates, uploads, layout reads and hidden marker work. Load building rendering at street zoom or explicit selection. The performance contract and measured scope are documented in [PERFORMANCE](PERFORMANCE.md).

## Integration priority — performance and teammates (2026-11-28)

Keep the refined geographic map, single atmosphere, smooth travel tail and blue self-location dot as the baseline. Teammate stick figures apply to Friends; the historical GPU endpoint and current self marker both remain blue so flights and ground travel use one aligned endpoint. Keep the latest right-end All dot and tap-to-jump timeline, original media-tile chooser icons with immediate selection, and photo-first stack previews. Place entries, voice playback and handleable prints share the geographic model view; verified models stay inside MapLibre, with no separate model canvas. Preserve lazy loading and cleanup.

## 2026-11-28 — Reloadable demo onboarding

**Confirmed user direction:** every fresh load begins at sign-in, with a playful, spinning illustrative globe, friends, travel and a popping photo; a white slogan sits below, Google is the primary sign-in option, email uses a six-digit verification step, and a top-right Skip is available throughout.

**Implementation choice:** an isolated Three.js storybook globe uses original simplified continent silhouettes, names/colors from the existing explicitly fictional friends, an illustrative Atlantic trip and the team's Barcelona photo. These introductory positions are fictional illustrations, separate from Friends and the persistent geographic map. The slogan is “A little closer, wherever life goes.” Existing Allo, framed media and dark glass materials carry through. No new frontend framework or dependency is introduced.

**Demo boundary:** Google opens a local demo-account choice, email stays in memory, and `123456` verifies locally with green borders before Open my map. No OAuth, email sending, password, real account or persistence is implemented. Skip and either sign-in route reveal the same already-mounted map. Reload always starts over. Reduced motion freezes the illustration; hidden tabs pause it; completion disposes its graphics.


## 2026-11-28 — Onboarding uses the actual application globe

**Confirmed correction:** remove the top-left wordmark, rotating location caption, supporting description and demo/illustrated footer. The intro contains the heading, two sign-in actions and Skip. Use the actual application globe, photo frames and people markers.

**Supersedes the illustrative-globe choice above:** onboarding now frames the one persistent MapLibre instance in an upper viewport, with its real night map style, geography, atmosphere, sky and sunlight. No extra Three.js sphere or generated continent texture remains. Photos use `createMediaTile()` and existing authentic place mappings. People use `createLocationMarkerElement()`, extracted unchanged from Friends so both views share the same markup and CSS. Intro travel/people positions remain fictional scenario data. The scene slowly rotates the actual map, pops shared photo tiles and moves a shared person marker; completion removes only its temporary markers and restores the full map viewport/camera. Provider credits remain accessible. Authentication remains a local demo.


## 2026-11-28 — Minimal sign-in and automatic entry

**Confirmed direction:** reduce onboarding to essential copy, brighten the globe with more saturated greens, make actions thicker, reuse the app's glass Back/arrow controls and enter automatically after code validation.

The intro heading is “Keep your memories close.” Email uses “Sign in,” Email address and Continue; verification uses “Enter code,” the address, six fields and a concise demo-code hint. The Google account-choice and welcome/success screens are removed; its demo action enters immediately. The code validates on the sixth digit or a complete paste, shows only an inline error on mismatch, and enters after a 180ms green border response (immediately with reduced motion). Back/Skip/page exit cancel pending entry. This remains a local simulation, with no OAuth/email API.

Buttons are 64px high; the email action and 52px Back use the shared glass class. Onboarding temporarily applies brighter saturated land/ocean paint to the existing map and a small canvas brightness/saturation boost. The original paint values and full app camera return on entry. No map asset or production account behavior changes.

## 2026-11-28 — Restore compact multi-avatar Friends clusters

**Confirmed requirement:** restore the earlier collapsed group treatment: two profile pictures side by side, three in a triangle, four in a square, and a +N fourth slot for larger groups. The cluster keeps the same 42px footprint as a single person marker. This supersedes the single representative photo with curved count/distance label. Each face retains its accent border. The entire group remains one button that zooms to frame everyone before individual selection. Retain marker/projection caches and scope cleanup.

## 2026-11-28 — Reliable card transitions, Friends history and month shortcuts

**Confirmed requirements:** cards must reopen consistently from singles or stacks. Sheet entrance owns its frame independently of model preparation. Each visit has a generation token; obsolete model loads, close timers and entry animations cannot mutate a new visit. Entry motion is abortable and restores hidden photo/map elements. Interrupted sheet drags clear before reopening. Repeated Back/Escape shares one return transition.

Friends retains the timeline with separate dated histories for Raghav, Owen and Stephen, primarily Waterloo and occasional Toronto days. Home areas, routines, dates and sample images are explicitly fictional demo data. Public cached OpenStreetMap paths provide interpolation only, not GPS records. Each friend's dates/locations independently filter their sample memories. On entry, frame all currently shown people once with padding; afterward Friends timeline scrubbing never follows, fits or pans the camera and draws no travel trails. Ishan's dated position remains independent and follows his existing trip.

Avatar grouping uses real geographic proximity (all members within 15m), never screen overlap or zoom. Different campus locations stay separate at every zoom. Small screen offsets and short static position anchors keep separate avatars readable; they do not merge them into a shared group or imply travel paths. Actual colocated groups keep the pair/triangle/square treatment and group zoom.

Month shortcuts flank the selected date, using matching 17px typography, grey labels and the existing filled MingCute chevrons. Last month/Next month preserve the day where available, clamp shorter months and history bounds, and the latest month leads to All. Ruler-tap All/return behavior stays intact.

## 2026-11-28 — Default new notes to STC

**Confirmed requirement:** only new notes start Location at Science Teaching Complex, University of Waterloo (`stc-waterloo` coordinates from the shared registry), regardless of the map's current centre. Search/pan can still change the location. Photo, video and audio defaults retain their existing behavior.
