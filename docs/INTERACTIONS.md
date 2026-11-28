# Interaction contracts

## Current implementation: map foundation

The latest user direction is to reserve the design and work only on the real map, dropdown and profile. No presentation UI exists outside the phone. No memories, annotations, photos, creation controls, timeline or bottom navigation appear yet.

### Real geography and globe

The map stays mounted for the entire session. Drag to pan/rotate, wheel or pinch to zoom, double-click to zoom in, and use keyboard arrows or +/−. It supports street-level detail through the complete globe without artificial local bounds. Start in downtown Toronto. Low zoom uses stylized vector geography, colored elevation relief, hillshade and an atmospheric scattering shader on the same globe. One continuous style gradually desaturates to grey detailed streets; there is no photographic layer or satellite-to-map transition. Source attributions remain accessible. Large wheel/trackpad gestures now accumulate an explicit zoom target (up to 4.5 levels per event, 150ms settling), while small movements retain precision. Zoom is centre-anchored because around-point easing is unsupported on this globe camera. Pinch remains native at a slightly faster rate.

For fast keyboard inspection, focus the map and use **Home** to frame Earth or **End** to return to downtown Toronto. These shortcuts add no on-screen controls. At close zoom, right-drag or Control-drag tilts/rotates; on touch use two-finger vertical tilt. Shift+Up/Down also changes pitch. Buildings extrude from zoom 14 to 15 using available footprints/heights. Reduced motion removes camera animation. A future timeline can call `flyTo({ longitude, latitude, zoom, duration })` on the controller from `createMemoryMap`; the method stops an in-progress flight before starting another. Coordinates use longitude/latitude, never illustration pixels.

Do not ask for geolocation implicitly. No user location, background tracking or route inference is involved. The starting coordinates are a fixed public city location.

### Map selector

The top-centre **Your map** pill expands into the same surface: a rounded glass card inset 16px from screen edges with padded rows. The chevron rotates and profile fades while it is open. Only the actual personal collection is listed; no fake friend/group collections. Selecting it closes the card and preserves the camera. Opening/closing does not remount the map.

### Profile

The top-right profile button toggles a matching glass panel beneath it. It contains a generic profile identity, personal-map entry and private-default product intent. There are no fake accounts, invitations, settings toggles or authentication. The map entry opens the selector. Only one panel can be open.

### Dismissal and keyboard

Click the active trigger again, click outside the card or press Escape to close. Escape returns focus to the trigger. These are nonmodal popovers: Tab can move through the panel and closes it on exit; hidden contents are inert. Map gestures are blocked behind an open panel and resume after dismissal. Controls have accessible names and expanded states. The mouse touch circle does not interfere with pointer events; touch keeps native gesture handling.

### Loading

A small spinner indicates initial map loading. Network/WebGL failures expose a concise retry surface inside the phone. Tile services require Internet access. A relief-tile failure leaves actual vector geography available rather than silently substituting a drawing.

## Future product contracts — deliberately deferred

These remain product requirements, not currently displayed or implemented screens:

- Memories use original dates, places and optional people; photos, text, audio and videos are geographically anchored. The teammate will supply authentic content. Do not reinsert sample artefacts.
- At close zoom show individual memories; at wider zoom let the same objects gather into tactile stacks. Evaluate overlap, representative imagery and thresholds with real data.
- Memory details and lightweight creation preserve map context in focused trays. Audio requires explicit playback. Never infer tracked travel routes from sparse memories.
- Timeline is opt-in and operates on individual calendar days, including empty days, beneath a fixed ruler indicator. Default and exit show all dates. An annual cumulative filter is not a substitute.
- Date changes eventually drive interruptible geographic camera transitions, including intercontinental movement. Multiple distant same-day memories need a fit-bounds policy; empty-day camera behaviour, surrounding-memory visibility and long-range date navigation remain open.
- Calendar dates must remain distinct from upload timestamps. Do not convert date-only memories through local-midnight UTC or invent original times. Preserve known original timezones.
- Real map switching updates the same canvas with intentional sharing permissions. Friend/group organization is open, and accounts/shared access need a backend.

Typography is Allo Medium in controls and supported Latin geographic labels. Non-Latin glyphs retain Noto fallback.
