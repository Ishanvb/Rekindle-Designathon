# Design language

## Required reference

Read Benji Taylor's [Family Values](https://benji.org/family-values) before significant visual or interaction decisions. It was read during initialization. Apply its principles of simplicity, continuity and selective delight; do not reproduce Family's branding or wallet interface.

Our application of that philosophy: expose the current task, keep the map in view during transient work, and make transitions clarify the relationship between states. A tray should have a focused purpose and can change size as its content changes. Frequent actions should stay fast; reserve expressive moments for meaningful events such as saving a memory.

## Composition and hierarchy

The structural reference supplied in text describes an expansive map, a compact top-centre switcher, top-right profile and optional bottom timeline. No complete product wireframe was supplied. The add-tray screenshot establishes the lifted rounded map above a black lower surface. Later directions supersede its dimming and colored pills: the map stays clear throughout creation, and media choices use framed square tiles.

Understate geography: muted land, restrained water and parks, quiet labels, little commercial detail. Personal content must be the strongest visual layer. Compact floating controls should sit above the map rather than partition it into sections. Avoid generic red pins as the primary content representation.

The surrounding UI should be precise and systematic. Memory artefacts may be more human: slight photo rotations, restrained stacking, small note surfaces, legible expressive annotations and distinct audio indicators. Keep decoration subordinate to recognition and navigation. Nostalgia should come from meaningful content, rather than indiscriminate vintage filters.

## Materials, type and motion

Aim for Apple-inspired restraint, readable typography, considered spacing, high-quality consistent icons, clear states and subtle material depth. Minimal need not be sterile; playful need not be childish. The latest direction explicitly requests carefully made liquid-glass-like controls. Use restrained translucency, blur, bright edge highlights and depth in those controls; keep the map clear. Avoid large permanent headers, dashboards and scrapbook decoration.

Contextual trays preserve the map behind memory details, creation, media choice or profile tasks. Give each a clear title and dismiss/back control. State changes should preserve object identity where practical: photos become stacks, the same map changes contents, a selected object opens nearby. Interrupt camera animations during new gestures. Motion must clarify cause and effect without delaying repeated actions. Support `prefers-reduced-motion`.

## Current phone foundation — 2026-11-28 revision

The page contains **only a centred phone** on a plain dark neutral background. Remove the wordmark, presentation text, section shortcuts, captions and footer. Preserve a frontal titanium-style bevel, black bezel, side buttons, rounded display, status bar, Dynamic Island-style cutout and home indicator. The small grey circle still replaces the mouse inside the screen. This is a browser prototype, not native iOS.

The real map fills the entire screen. Start over downtown Toronto, with actual street geometry, parks, water, neighbourhood labels and building footprints. At world scale show stylized vector geography, elevation-based color relief and hillshade on the same globe, with MapLibre's atmospheric scattering shader, a dark space backdrop and subtle stars. Keep one map style throughout: color at world scale gradually desaturates into muted charcoal greys at street scale across zoom 3–13. The UI and map stay in dark mode at every zoom. No satellite-to-map crossfade. This is custom styling of OpenFreeMap data, not Apple MapKit or Apple's proprietary imagery.

The top-centre **My Map / Friends** segmented switcher, top-right profile and bottom-centre plus pill are the persistent product controls. Both map choices are always visible; there is no dropdown, chevron or expanding map card. A rounded selection surface slides between the segments. Use dark translucent glass, subtle edge highlights and soft shadows, with clear selected and unselected text. Switching scope preserves the same map and camera.

The profile uses the same dark glass materials in a compact top-anchored panel. Do not invent names, friends or memory collections. The Friends scope is an empty foundation awaiting authentic shared data, not a working social backend. The user supplied an Apple Maps globe reference: deep blue oceans, teal land, subtle relief and a blue atmospheric rim. Use its cartographic feel rather than photographic realism. Required map attribution remains available. The demo build adds authentic memories (see the section below); still no bottom navigation.

**Map look (2026-11-28 decision):** two globes by time of day. **Day** = natural style (`assets/map-style.json`: green land, blue water in distinct mid-tones, black space with stars, blue atmospheric rim, white labels with dark halos). **Night** = Raghav's dark style (`assets/map-style-night.json`: navy/teal globe fading to charcoal streets, pale labels). Both show area names (countries, cities, neighbourhoods), not street names. At street zoom the day map becomes a minimal cartoon city (DECISIONS, "Cartoon city at street zoom"): pale blocks, blue-grey roads with yellow dashed centre lines, raised sidewalks and plain 3D boxes without windows (no trees or street furniture). A visited place is its cartoon miniature built out as a 3D building on its real footprint, growing a little (never overlapping another place) as you zoom out; as the ground turns green (z13–12) it fades into the miniature billboard, and those gather into city stacks further out. The globe stays north-up. Allo Medium for UI and map labels. Twinkling stars and an atmospheric glow surround the globe when zoomed out.

A progressive backdrop blur softens roughly the bottom 186px of the map, increasing toward the home indicator. Use graduated masks and blur strengths rather than a hard-edged blurred panel. This layer is decorative, passes pointer gestures through, and leaves attribution readable above it. The blur provides a soft backdrop for the separate plus pill and adds no bottom navigation.

A mirrored six-layer progressive blur covers the fixed top 76px, fading out at the switcher’s upper edge so controls stay sharp. The simulated system status bar uses a system/SF font stack at 17px/600, a 59px status region, refined signal/Wi-Fi/battery geometry and a 124×36px island. Allo remains the font for product controls and map labels. These proportions belong to the existing 390×844 browser phone study; they are not a claim of exact native chrome for a specified iPhone model.

Scale the phone to fit the available viewport without surrounding UI or page scroll. Keep the status bar and home indicator pale against the dark map. Honour reduced motion for the camera, selected segment, profile panel and add-tray transition.

The teammate’s profile refinement keeps subtle glass gloss without bright highlights. The compact card contains identity, Friends and Account sections; rows transition into in-card screens with a back control and height easing. Use neutral identity placeholders and honest empty friend states. The profile photo is a local session preview. No hover styling is added.

## Add chooser and split creation surface

Use filled MingCute icons for general product actions such as plus and profile; the four media choices use custom tiles. Simulated system status icons use their own refined iPhone-like geometry. Use a small horizontal pill with a centered filled MingCute plus icon. Match the switcher’s dark glass material, rounded edges and subtle highlights. Keep it separate from map attribution and the home indicator.

On opening, lift and slightly scale the existing map UI into a rounded upper card while a black chooser is revealed below. Keep the map bright and clear in the chooser, editors and review; the latest user direction removes the earlier dimming and whole-map blur. The physical phone frame stays fixed and the same map remains mounted. Keep the exposed corners pure black, explicitly clip the map surface and retain its subtle 10%-white lower border. The supplied reference establishes this spatial relationship. Keep the transition interruptible and remove travel/scale animation under reduced motion.

Present four full-width option rows inset 16px from the screen edges, with 44px corner radii that echo the lifted surface and 4px vertical gaps. Each row has a 5%-white fill at rest and 10% when selected. Do not add hover styling; feedback comes from taps, presses and dragging. Inside, pair custom media tiles with Allo Medium labels. **Photos, Note, Audio and Video are confirmed by the user.** The reference supplies the layout and opening motion; its Camera/Photo library/Link/Music labels are not the product choices. Selecting a type replaces the choices with its focused editor. The user permits sample illustrated content in chooser tiles and a separate demo photo/video library for the creation flow. Chooser artwork is decorative, not a saved memory. Use explicit microphone permission only when the user starts audio recording.

The four media icons share a rounded-square silhouette, a clean white frame, a very thin dark inner edge, a soft drop shadow and modest individual static rotations. Keep their shape and scale consistent so they can later represent authentic map content. Photos contains a small original cartoon landscape preview. Note resembles a close crop of a paper’s top-left corner: leave top and left padding, then let faint grey, unreadable writing extend past the other edges. Audio contains a waveform; Video uses a clear play symbol over a preview. The chooser icons are decorative within named controls and add no hover effect or independent animation. Reuse the same visual frame for selected content in review and for confirmed map additions. Stacks and piles remain deferred.

The handle follows the card continuously: dragging up expands the lower area; dragging down returns the map. Choices desaturate and fade as they retreat, while the map remains undimmed. Keep 8px of visual separation above the 4px handle mark and 8px below, plus 4px between option rows. Release snaps based on position and recent velocity, with mild resistance above the maximum. Preserve keyboard equivalents and reduced motion.

## Media creation and placement

Keep the black lower pane simple: a 16px centred title, filled MingCute Back icon, active content and large rounded actions near the bottom. No Cancel button. Avoid explanatory paragraphs, decorative panels or extra navigation. Galleries use soft progressive blur/fades at scroll boundaries without clipping selection corners. Video durations use plain text over a subtly blurred corner. The upper map is part of the task and stays clear during editing/review.

- **Photos:** a dense demo image grid, a clear selected state and a full-width Choose Photo action lead to a larger preview. Selection proposes the sample’s approximate demo location; a small truthful location label replaces any claim of automatic EXIF detection.
- **Video:** the same library/review structure, using actual playable clips and matching posters. Provide a simple start/end preview range without implying a rendered crop or exported trimmed file.
- **Note:** a generous writing surface with minimal placeholder text; continue to review once there is content. The resulting tile suggests the paper treatment with the entered text.
- **Audio:** a large central waveform, elapsed seconds below and prominent recording controls. Start is deliberate; pause/resume and stop reflect a real microphone recording. Errors or denied permission receive a short, actionable state. Playback is explicit.

Review pairs the selected artefact with the clear upper map. A fixed centre target makes location adjustment legible: pan the map beneath it, then confirm/add. Submission is a slower, approximately 2.7-second celebration: the tile rises large toward the viewer in the full screen centre while the background briefly darkens, turns, then drops onto its geographic position with a restrained pale particle effect. Reduced motion removes the dimming, travel and particles. Recording uses a calm red signal history to the left of a fixed cursor, with grey unrecorded space to its right. Preserve the map camera and avoid seeded memory decorations. Session-only storage, missing original-date editing and simulated source locations are prototype limitations, not hidden production features.

## Accessibility acceptance

- Aim for 44 CSS-pixel touch targets, readable contrast and visible keyboard focus.
- Every icon action needs a name. Decorative hardware and map geometry should be hidden from assistive technology.
- Offer a memory list as an alternative to visual map exploration.
- Timeline must support arrows and a date jump, not just dragging; announce the selected date and memory count.
- Sheets must support Escape, focus entry, focus containment and return to the opener.
- Reduced motion must remove nonessential transitions. Playback needs explicit controls, with captions/transcripts where media permits.

## Typography and 3D — latest direction

Use [Allo](https://allo.joshpuckett.me/) by Josh Puckett. **Medium (500)** is the default for interface text and Latin country, city, water and road labels. The official 1.1.1 WOFF2 files are hosted locally with the SIL OFL license. MapLibre font faces render the actual font on the map; changing only CSS would not change geographic glyphs. Non-Latin scripts fall back to Noto. Regular and Semibold are available for restrained hierarchy.

At street zoom, real footprint geometry and known render heights become simple lit building volumes. Use muted grey faces, subtle directional light and vertical gradients against dark streets. Start flat; allow right-drag, Control-drag, two-finger tilt and Shift+arrow keys up to 70 degrees. There are no imported photogrammetric landmarks. Buildings without supplied heights use a simple minimum volume; do not claim measured heights or complete worldwide coverage.

Zoom must feel easy: deliberate wheel/trackpad swipes can move several zoom levels without per-frame caps. Keep fine movements smooth, centre the zoom on the phone map and retain pinch controls. Limit the widest view to a readable complete Earth rather than a tiny distant dot.

## Contrast and road hierarchy

Labels use opaque, high-contrast foregrounds and crisp opposing halos, with zero halo blur. Use pale text and dark halos at every zoom. Do not invert the label palette or interpolate text and halos into similar mid-tones. Geographic text has a readable minimum size, and the map backing canvas uses 2×–3× resolution with antialiasing. System chrome uses the graduated top blur and tint for contrast.

Roads are geographic context, not navigation emphasis. No numbered highway shields, yellow motorway treatment or oversized trunk-road strokes. Keep roads in the same quiet neutral family; city/place labels and future personal memories have priority.

## Miniatures, stacks and flight — demo build

Places are shown as **tiny architectural scale models** of the actual building: isometric 3/4 view from slightly above, soft studio light, a small square base, real signage and facade colours, no people or added text. The style reference is Peng Zheng's SoMa apartment tour. Every render uses the same prompt, tool, camera angle and light direction (upper-left, matching the map's 3D building light) so the set reads as one family. They're the most prominent objects on the grey street map; the real 3D buildings stay quiet context.

Memories peek out behind their miniature as a restrained tactile stack: up to three small thumbnails with slight rotation and soft shadow. At globe and region zoom, a city's miniatures gather into one stack. The same objects regroup rather than being replaced by pins.

The plane is a small, simple monochrome glyph. The arc is a thin dashed line in a quiet tone that fades once the plane lands. These moments are the demo's "selective delight": keep them brief (about 6 s), interruptible and absent under reduced motion. The detail tray uses the existing glass material and shows the miniature large at the top; memory media sits on calm surfaces beneath it.
