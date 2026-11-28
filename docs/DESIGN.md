# Design language

## Required reference

Read Benji Taylor's [Family Values](https://benji.org/family-values) before significant visual or interaction decisions. It was read during initialization. Apply its principles of simplicity, continuity and selective delight; do not reproduce Family's branding or wallet interface.

Our application of that philosophy: expose the current task, keep the map in view during transient work, and make transitions clarify the relationship between states. A tray should have a focused purpose and can change size as its content changes. Frequent actions should stay fast; reserve expressive moments for meaningful events such as saving a memory.

## Composition and hierarchy

The structural reference supplied in text describes an expansive map, a compact top-centre selector, top-right profile and optional bottom timeline. No wireframe image was attached or available to inspect. Reconcile actual wireframe details when it arrives.

Understate geography: muted land, restrained water and parks, quiet labels, little commercial detail. Personal content must be the strongest visual layer. Compact floating controls should sit above the map rather than partition it into sections. Avoid generic red pins as the primary content representation.

The surrounding UI should be precise and systematic. Memory artefacts may be more human: slight photo rotations, restrained stacking, small note surfaces, legible expressive annotations and distinct audio indicators. Keep decoration subordinate to recognition and navigation. Nostalgia should come from meaningful content, rather than indiscriminate vintage filters.

## Materials, type and motion

Aim for Apple-inspired restraint, readable typography, considered spacing, high-quality consistent icons, clear states and subtle material depth. Minimal need not be sterile; playful need not be childish. Avoid excessive glass, unnecessary gradients, large permanent headers, card-heavy dashboards and elaborate scrapbook decoration.

Contextual trays preserve the map behind memory details, creation, media choice or profile tasks. Give each a clear title and dismiss/back control. State changes should preserve object identity where practical: photos become stacks, the same map changes contents, a selected object opens nearby. Interrupt camera animations during new gestures. Motion must clarify cause and effect without delaying repeated actions. Support `prefers-reduced-motion`.

## Initial phone prototype — provisional

The desktop preview is a neutral studio containing a flat, frontal iPhone-like device: titanium bevel, black inner bezel, side buttons, Dynamic Island-style cutout, 9:41 status bar with signal/Wi-Fi/battery, rounded screen and home indicator. A small grey circle replaces the mouse inside the screen; touch and keyboard users retain their normal input methods. Hardware appearance is a demonstration frame, not a claim of native iOS functionality.

Warm neutral surfaces, dark charcoal text, a restrained burnt-orange accent and system sans typography are temporary starting points. “Rekindle” is a project label, not an approved product name. CSS tokens in `src/styles.css` centralize these choices. The default view contains a Waterloo-inspired schematic and photo/note fixtures. External photo sources are recorded in `assets/README.md`.

On narrow screens the phone scales to available space; the map remains usable and controls do not depend on hover. The final responsive desktop product layout remains unresolved; the studio is a prototype presentation surface.

## Accessibility acceptance

- Aim for 44 CSS-pixel touch targets, readable contrast and visible keyboard focus.
- Every icon action needs a name. Decorative hardware and map geometry should be hidden from assistive technology.
- Offer a memory list as an alternative to visual map exploration.
- Timeline must support arrows and a date jump, not just dragging; announce the selected date and memory count.
- Sheets must support Escape, focus entry, focus containment and return to the opener.
- Reduced motion must remove nonessential transitions. Playback needs explicit controls, with captions/transcripts where media permits.
