# Design language

## Required reference

Read Benji Taylor's [Family Values](https://benji.org/family-values) before significant visual or interaction decisions. It was read during initialization. Apply its principles of simplicity, continuity and selective delight; do not reproduce Family's branding or wallet interface.

Our application of that philosophy: expose the current task, keep the map in view during transient work, and make transitions clarify the relationship between states. A tray should have a focused purpose and can change size as its content changes. Frequent actions should stay fast; reserve expressive moments for meaningful events such as saving a memory.

## Composition and hierarchy

The structural reference supplied in text describes an expansive map, a compact top-centre switcher, top-right profile and optional bottom timeline. No wireframe image was attached or available to inspect. Reconcile actual wireframe details when it arrives.

Understate geography: muted land, restrained water and parks, quiet labels, little commercial detail. Personal content must be the strongest visual layer. Compact floating controls should sit above the map rather than partition it into sections. Avoid generic red pins as the primary content representation.

The surrounding UI should be precise and systematic. Memory artefacts may be more human: slight photo rotations, restrained stacking, small note surfaces, legible expressive annotations and distinct audio indicators. Keep decoration subordinate to recognition and navigation. Nostalgia should come from meaningful content, rather than indiscriminate vintage filters.

## Materials, type and motion

Aim for Apple-inspired restraint, readable typography, considered spacing, high-quality consistent icons, clear states and subtle material depth. Minimal need not be sterile; playful need not be childish. The latest direction explicitly requests carefully made liquid-glass-like controls. Use restrained translucency, blur, bright edge highlights and depth in those controls; keep the map clear. Avoid large permanent headers, dashboards and scrapbook decoration.

Contextual trays preserve the map behind memory details, creation, media choice or profile tasks. Give each a clear title and dismiss/back control. State changes should preserve object identity where practical: photos become stacks, the same map changes contents, a selected object opens nearby. Interrupt camera animations during new gestures. Motion must clarify cause and effect without delaying repeated actions. Support `prefers-reduced-motion`.

## Current phone foundation — 2026-11-28 revision

The page contains **only a centred phone** on a plain dark neutral background. Remove the wordmark, presentation text, section shortcuts, captions and footer. Preserve a frontal titanium-style bevel, black bezel, side buttons, rounded display, status bar, Dynamic Island-style cutout and home indicator. The small grey circle still replaces the mouse inside the screen. This is a browser prototype, not native iOS.

The real map fills the entire screen. Start over downtown Toronto, with actual street geometry, parks, water, neighbourhood labels and building footprints. At world scale show stylized vector geography, elevation-based color relief and hillshade on the same globe, with MapLibre's atmospheric scattering shader, a dark space backdrop and subtle stars. Keep one map style throughout: color at world scale gradually desaturates into muted charcoal greys at street scale across zoom 3–13. The UI and map stay in dark mode at every zoom. No satellite-to-map crossfade. This is custom styling of OpenFreeMap data, not Apple MapKit or Apple's proprietary imagery.

Only the top-centre **Your Map / Friends** segmented switcher and top-right profile remain as product controls. Both map choices are always visible; there is no dropdown, chevron or expanding map card. A rounded selection surface slides between the segments. Use dark translucent glass, subtle edge highlights and soft shadows, with clear selected and unselected text. Switching scope preserves the same map and camera.

The profile uses the same dark glass materials in a compact top-anchored panel. Do not invent names, friends or memory collections. The Friends scope is an empty foundation awaiting authentic shared data, not a working social backend. The user supplied an Apple Maps globe reference: deep blue oceans, teal land, subtle relief and a blue atmospheric rim. Use its cartographic feel rather than photographic realism. No sample memories or bottom product controls are displayed; required map attribution remains available.

A progressive backdrop blur softens roughly the bottom 186px of the map, increasing toward the home indicator. Use graduated masks and blur strengths rather than a hard-edged blurred panel. This layer is decorative, passes pointer gestures through, and leaves attribution readable above it. It adds no bottom toolbar or other product controls.

Scale the phone to fit the available viewport without surrounding UI or page scroll. Keep the status bar and home indicator pale against the dark map, with a subtle top wash for contrast. Honour reduced motion for the camera, selected segment and profile panel.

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

Labels use opaque, high-contrast foregrounds and crisp opposing halos, with zero halo blur. Use pale text and dark halos at every zoom. Do not invert the label palette or interpolate text and halos into similar mid-tones. Geographic text has a readable minimum size, and the map backing canvas uses 2×–3× resolution with antialiasing. System chrome uses a subtle safe-area wash for contrast.

Roads are geographic context, not navigation emphasis. No numbered highway shields, yellow motorway treatment or oversized trunk-road strokes. Keep roads in the same quiet neutral family; city/place labels and future personal memories have priority.
