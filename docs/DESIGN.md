# Design language

## Required reference

Read Benji Taylor's [Family Values](https://benji.org/family-values) before significant visual or interaction decisions. It was read during initialization. Apply its principles of simplicity, continuity and selective delight; do not reproduce Family's branding or wallet interface.

Our application of that philosophy: expose the current task, keep the map in view during transient work, and make transitions clarify the relationship between states. A tray should have a focused purpose and can change size as its content changes. Frequent actions should stay fast; reserve expressive moments for meaningful events such as saving a memory.

## Composition and hierarchy

The final composition places a full-width timeline immediately above the bottom control row with profile left, My Map / Friends centre and circular plus right. All is the timeline’s resting state. No complete product wireframe was supplied. The add-tray screenshot establishes the lifted rounded map above a black lower surface. Later directions supersede its dimming and colored pills: the map stays clear throughout creation, and media choices use framed square tiles.

Understate geography: muted land, restrained water and parks, quiet labels, little commercial detail. Personal content must be the strongest visual layer. Compact floating controls should sit above the map rather than partition it into sections. Avoid generic red pins as the primary content representation.

The surrounding UI should be precise and systematic. Memory artefacts may be more human: slight photo rotations, restrained stacking, small note surfaces, legible expressive annotations and distinct audio indicators. Keep decoration subordinate to recognition and navigation. Nostalgia should come from meaningful content, rather than indiscriminate vintage filters.

## Materials, type and motion

Aim for Apple-inspired restraint, readable typography, considered spacing, high-quality consistent icons, clear states and subtle material depth. Minimal need not be sterile; playful need not be childish. The latest direction explicitly requests carefully made liquid-glass-like controls. Use restrained translucency, blur, bright edge highlights and depth in those controls; keep the map clear. Avoid large permanent headers, dashboards and scrapbook decoration.

Contextual trays preserve the map behind memory details, creation, media choice or profile tasks. Give each a clear title and dismiss/back control. State changes should preserve object identity where practical: photos become stacks, the same map changes contents, a selected object opens nearby. Interrupt camera animations during new gestures. Motion must clarify cause and effect without delaying repeated actions. Support `prefers-reduced-motion`.

## Current phone foundation — 2026-11-28 revision

The page contains **only a centred phone** on a plain dark neutral background. Remove the wordmark, presentation text, section shortcuts, captions and footer. Preserve a frontal titanium-style bevel, black bezel, side buttons, rounded display, status bar, Dynamic Island-style cutout and home indicator. The small grey circle still replaces the mouse inside the screen. This is a browser prototype, not native iOS.

The real map fills the screen in the dark palette from `assets/map-style-night.json`: rich blue/green globe, dark slate streets, blue-grey buildings, teal parks and pale high-contrast labels. Preserve the team’s sunlight/night shading, sky, geographic memory tiles and plain 3D buildings. The natural day style remains an optional asset, not the startup palette. One geographic projection/camera serves every zoom; no satellite crossfade or proprietary Apple imagery is involved. Sun shading does not automatically swap whole styles.

The full-width timeline above the bottom row of profile, **My Map / Friends** and circular plus are the persistent product controls. Both map choices are always visible; there is no dropdown, chevron or expanding map card. A rounded selection surface slides between the segments. Use dark translucent glass, subtle edge highlights and soft shadows, with clear selected and unselected text. Switching scope preserves the same map and camera.

The profile uses the same dark glass materials in a compact panel that opens upward from the bottom-left trigger. Keep authentic media distinct from the requested supplemental demo notes/audio. The Friends scope uses labelled simulated people, not a working social backend. The user supplied an Apple Maps globe reference: deep blue oceans, teal land, subtle relief and a blue atmospheric rim. Use its cartographic feel rather than photographic realism. Required map attribution remains available. The demo build adds authentic memories (see the section below); still no bottom navigation.

**Map look (latest 2026-11-28 decision):** default to `assets/map-style-night.json`, with rich saturated blue/green geography gradually blending into dark slate streets, blue-grey buildings and teal parks, plus pale high-contrast labels. The natural green/blue `assets/map-style.json` remains an optional asset, not the startup style. Whole-style switching is not automatic. Hide country/global labels at globe zoom while retaining borders; reveal local area names closer to the map. Keep quiet roads, plain real 3D building boxes, Allo Medium labels, stars and an atmospheric rim. No custom windows, lampposts, crosswalks, trees or building-miniature markers. Sunlight/night shading is independent of the palette. Offline AI miniature rendering is tooling only; never mount those markers at startup. Flight trails rise above the globe with readable, exaggerated altitude; this is a fictional journey visualization, not measured flight data.

Matching progressive backdrop treatments soften the top and bottom edges over a long transition, increasing toward the status bar and home indicator respectively. Use matching soft top/bottom blur and fade treatments, with long graduated transitions rather than a hard-edged panel. This layer is decorative, passes pointer gestures through, and leaves attribution readable above it. The blur backs the bottom profile/switcher/add row and adds no bottom navigation.

Progressive top blur and a dark wash extend from the very top behind the status bar. A matching soft bottom treatment backs the timeline and controls; text and marks stay sharp and readable over geography. The simulated system status bar uses a system/SF font stack at 17px/600, a 59px status region, refined signal/Wi-Fi/battery geometry and a 124×36px island. Allo remains the font for product controls and map labels. These proportions belong to the existing 390×844 browser phone study; they are not a claim of exact native chrome for a specified iPhone model.

Scale the phone to fit the available viewport without surrounding UI or page scroll. Keep the status bar and home indicator pale against the dark map. Honour reduced motion for the camera, selected segment, profile panel and add-tray transition.

The teammate’s profile refinement keeps subtle glass gloss without bright highlights. The compact card contains identity, Friends and Account sections; rows transition into in-card screens with a back control and height easing. Use neutral identity placeholders and honest empty friend states. The profile photo is a local session preview. No hover styling is added.

## Add chooser and split creation surface

Use filled MingCute icons for general product actions such as plus and profile; the four media choices use custom tiles. Simulated system status icons use their own refined iPhone-like geometry. Use a circular button at the bottom-right with a centered filled MingCute plus icon. Match the switcher’s dark glass material, rounded edges and subtle highlights. Keep it separate from map attribution and the home indicator.

On opening, lift and slightly scale the existing map UI into a rounded upper card while a black chooser is revealed below. Keep the map bright and clear in the chooser, editors and review; the latest user direction removes the earlier dimming and whole-map blur. The physical phone frame stays fixed and the same map remains mounted. Keep the exposed corners pure black, explicitly clip the map surface and retain its subtle 10%-white lower border. The supplied reference establishes this spatial relationship. Keep the transition interruptible and remove travel/scale animation under reduced motion.

Present four full-width option rows inset 16px from the screen edges, with 44px corner radii that echo the lifted surface and 4px vertical gaps. Each row has a 5%-white fill at rest and 10% when selected. Do not add hover styling; feedback comes from taps, presses and dragging. Inside, pair custom media tiles with Allo Medium labels. **Photos, Note, Audio and Video are confirmed by the user.** The reference supplies the layout and opening motion; its Camera/Photo library/Link/Music labels are not the product choices. Selecting a type replaces the choices with its focused editor. The user permits sample illustrated content in chooser tiles and a separate demo photo/video library for the creation flow. Chooser artwork is decorative, not a saved memory. Use explicit microphone permission only when the user starts audio recording.

The four media icons share a rounded-square silhouette, a clean white frame, a very thin dark inner edge, a soft drop shadow and modest individual static rotations. Keep their shape and scale consistent so they can later represent authentic map content. Photos contains a small original cartoon landscape preview. Note resembles a close crop of a paper’s top-left corner: leave top and left padding, then let faint grey, unreadable writing extend past the other edges. Audio contains a waveform; Video uses a clear play symbol over a preview. The chooser icons are decorative within named controls and add no hover effect or independent animation. Reuse the same visual frame for selected content in review and for confirmed map additions. Map tiles share this treatment when they gather into tactile stacks or fan out at coincident locations.

The handle follows the card continuously: dragging up expands the lower area; dragging down returns the map. Choices desaturate and fade as they retreat, while the map remains undimmed. Keep 8px of visual separation above the 4px handle mark and 8px below, plus 4px between option rows. Release snaps based on position and recent velocity, with mild resistance above the maximum. Preserve keyboard equivalents and reduced motion.

## Media creation and placement

Keep the black lower pane simple: a 16px centred title, filled MingCute Back icon, active content and large rounded actions. No Cancel button or hover styling. The gallery leads with 12 authentic team photos and two videos, followed by 32 supplemental stock photos and three clips, with inset selection marks and plain duration text. Clip scrolling content inside its viewport; progressive blur/fades need solid backing so thumbnails cannot leak into the title or action area.

Photos/video selection, nonempty note writing and Continue from the recorded-audio preview lead to **Location**. Search or pan the clear upper map, then use **Choose location**. The draft marker is a white dot and a white rounded pill with the place name in black; it does not preview the media image. Final review shows the selected content, place and editable experience date. The map stays bright but stops accepting pan gestures here so the confirmed location cannot drift; Back/Edit location returns to adjustment. Resolve dates from capture metadata when available; otherwise show the current local upload/add day, still editable. Missing capture metadata does not disable Add memory. Keep stock demo date/location provenance truthful and separate experience dates from addition timestamps.

Audio uses thicker rounded red capsules for actual recorded amplitude history, a time ruler, a fixed cursor and grey unrecorded space. Make record, pause/resume and stop buttons feel tactile through press feedback. Audio stops into a settled recorded preview: the microphone is released immediately, playback is explicit, Discard returns to ready, and Continue sends the finished Blob to Location. Video supports a simple preview trim range, without suggesting a newly encoded file.

Adding sends the framed content tile along one continuous approximately 1.5-second arc with spring settling at its geographic point. There is no spin or held pose. Reduced motion removes the travel. Keep the persistent map and geographic memory tiles. Tap detail reveals the selected photo, video, readable note or audio player, with place/date and explicit playback. Full media management and durable storage remain deferred.

## Timeline and people markers

The timeline spans the phone immediately above the bottom profile/switcher/add row. The actual grey marks grow into taller, wider gold marks as they approach the centre, then shrink and return to grey as the next mark takes over. At rest a selected day has a 36px gold tick and a gold date label. All has a 4px white dot and white label. There is no stationary overlay, hidden tick, reset button or enclosing panel. Preserve edge fades and virtualized mark identity; motion follows input without an idle animation loop.

Every calendar day remains selectable at equal spacing, including days without memories. Quiet dots and short stems preserve the rhythm without gap wording; the historical blue dot supplies continuity. All is the rightmost/default endpoint. Drag left from All to move into earlier time; a tap on the ruler without dragging returns to All. Keep the date label as a date-picker trigger and preserve wheel/keyboard navigation. Filter by exact selected day, without dimmed surrounding dates. The dot/trail follow the presented timeline time smoothly along the actual route geometry, compressing stationary dwell during seeks rather than pausing and then leaping; native center-only camera updates follow that same dot and preserve apparent magnification, including globe latitude compensation. Manual map input interrupts following; never fit bounds or snap into street view.

At globe zoom, sunlight uses the astronomical subsolar position for the timestamp currently presented by the moving historical dot, including time of day and season. It follows displayed time rather than an unsmoothed scrub target. Continuous traversal of 24 hours produces a full westward turn; noon-to-noon jumps return to nearly the same orientation. A bounded low-pass follows partial turns, compresses skipped revolutions on large/fast jumps and finishes without an idle loop. Forty-eight subtle twilight caps preserve overall darkness and remain clipped at the date line and poles. Reduced motion applies the selected position immediately; All restores actual current sunlight. The itinerary timestamps are fictional and do not establish authentic capture times.

Switching between My Map and Friends fades memory tiles out and springs people markers in, without animating the map-owned marker transforms. Friends appear as simple circles: dark person-icon avatars with individual accent rings, no pin tail. Nearby people collapse into one circle of the same size containing miniature faces (pair, triangle or 2×2 square, with +N in the fourth slot past four). My Map’s own location is a blue dot with a white edge and gentle ripple, using the latest synthetic demo location in All and the interpolated historical position while scrubbing. It is separate from friend avatars and does not imply device GPS.

## Accessibility acceptance

- Aim for 44 CSS-pixel touch targets, readable contrast and visible keyboard focus.
- Every icon action needs a name. Decorative hardware and map geometry should be hidden from assistive technology.
- Offer a memory list as an alternative to visual map exploration.
- Timeline must support keyboard arrows and Home/End as well as pointer/wheel scrubbing; announce the selected date and memory count. Every day, including zero-memory days, must remain reachable; expose the selected date and memory count accessibly.
- Sheets must support Escape, focus entry, focus containment and return to the opener.
- Reduced motion must remove nonessential transitions. Playback needs explicit controls, with captions/transcripts where media permits.

## Typography and 3D — latest direction

Use [Allo](https://allo.joshpuckett.me/) by Josh Puckett. **Medium (500)** is the default for interface text and Latin country, city, water and road labels. The official 1.1.1 WOFF2 files are hosted locally with the SIL OFL license. MapLibre font faces render the actual font on the map; changing only CSS would not change geographic glyphs. Non-Latin scripts fall back to Noto. Regular and Semibold are available for restrained hierarchy.

At street zoom, real footprint geometry and known render heights become simple lit building volumes. Use muted grey faces, subtle directional light and vertical gradients against dark streets. Start flat; allow right-drag, Control-drag, two-finger tilt and Shift+arrow keys up to 70 degrees. There are no imported photogrammetric landmarks. Buildings without supplied heights use a simple minimum volume; do not claim measured heights or complete worldwide coverage.

Zoom must feel easy: deliberate wheel/trackpad swipes can move several zoom levels without per-frame caps. Keep fine movements smooth, centre the zoom on the phone map and retain pinch controls. Limit the widest view to a readable complete Earth rather than a tiny distant dot.

## Contrast and road hierarchy

Labels use opaque, high-contrast foregrounds and crisp opposing halos, with zero halo blur. Use pale text and dark halos at every zoom. Do not invert the label palette or interpolate text and halos into similar mid-tones. Geographic text has a readable minimum size, and the map backing canvas uses 2×–3× resolution with antialiasing. System chrome uses the graduated top blur and tint for contrast.

Roads are geographic context, not navigation emphasis. No numbered highway shields, yellow motorway treatment or oversized trunk-road strokes. Keep roads in the same quiet neutral family; city/place labels and future personal memories have priority.

## Map objects and performance restraint

Keep authentic photo/video tiles visible at all zooms and preserve the framed treatment for new memories. Building-miniature icons and city-building stacks are removed; do not restore them through a style fallback. The underlying vector map’s plain 3D building geometry remains. The merged build removes src/city.js and src/trees.js, including custom windows, lampposts and crosswalks.

Remove decorative trees, their generation and custom WebGL animation. The tree-specific continuous repaint loop is gone; no measured frame-rate improvement is claimed without profiling. Older miniature render assets and their pipeline are legacy material, not active map content. Overlapping memory tiles gather into tactile stacks; tapping opens geographic space, and coincident locations fan out at street zoom before a single tile opens detail. The continuous daily timeline filters these objects and follows explicitly synthetic location history. Ground legs use offline cached OpenStreetMap road/path geometry; flights follow great-circle arcs. Keep the globe north-up. A separate plane-icon presentation remains deferred.

## Building sculptures (latest, 2026-11-28)

Real mesh geometry carries the miniature look: warm ceramic, muted pastel glass and stone, brass highlights, rounded edges, physical facade relief and a thin beveled plinth. Each place has a distinct silhouette rather than a shared generic box or a photo billboard. The model sits on a quiet slate studio backdrop above the existing memory sheet; the persistent map returns on Back. Preserve Allo, compact contextual controls, no hover effects and reduced motion. Geometry is art-directed and interpretive where exterior references are missing.

## Latest direction — models replace real map buildings (2026-11-28)

The user rejected the separate sculpture stage, building chooser, previous/next controls, studio plinths and imposed yellow/orange pastel treatment. Those viewer files and UI are removed. `src/building-layer.js` draws GLB geometry inside the existing MapLibre canvas, projection and depth buffer; no second canvas or orbit-gallery UI is mounted. A memory at a verified modeled place eases the native map camera toward that building and hides memory cards while focused. Back/Escape restores the previous map. Places without a verified model keep their normal memory viewer. Preserve the concurrent timeline/travel work.

Exact dimensions come from the SAME OpenFreeMap vector-tile source as the map: `assets/models/footprints.geojson`, including all matched source building parts and their individual render_height/render_min_height. `src/building-footprint-model.js` generates geometry in metres, retaining polygon components, holes, source orientation and heights. There is no display-size multiplier. Photo-informed facade relief extends only centimetres from the source mass. Tile features sometimes group many unrelated buildings: `src/building-context.js` removes only the replaced polygon components and preserves the remaining components in a matching gray context layer; never filter away a whole grouped feature without restoring its unrelated components.

`assets/models/references.json` records research for all 15 places. Thirteen have verified source geometry. Biidaasige's individual play structures and Palm Green lack a matched source building polygon; no exact-size model is claimed or mounted there. Photos guide color, signage, glazing and characteristic forms, not invented geographic measurements. Source heights themselves can be approximate or disagree with real-world reference heights; matching map data is not a claim of surveying accuracy. No photographs with faces were uploaded for generation or newly committed.

Lighting follows the map's light direction, with subdued exterior materials, varied emissive window panes, opaque mullions, low-level facade occlusion and stronger interior emission on the dark map. Windows are illustrative, not live occupancy data. Apple Maps research used the public Canadian Detailed City Experience examples: https://www.apple.com/ca/newsroom/2022/03/apple-maps-delivers-new-beautifully-detailed-experiences-to-explore-canadian-cities/ . No proprietary Apple production pipeline or models are claimed.

Rebuild with `npm run models`; refresh source geometry explicitly with `node scripts/cache-building-footprints.mjs`. Runtime loads the checked-in models and makes no model-generation, geocoding or measurement requests. The normal map still loads map tiles.
