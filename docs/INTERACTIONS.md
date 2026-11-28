# Interaction contracts

## Current implementation: map foundation

The current interface includes the real dark map, My Map / Friends switcher, profile, decorative top/bottom progressive blur and a bottom plus entry for the add chooser. No presentation UI exists outside the phone. No memories, annotations, photos, creation editors, timeline or bottom navigation appear yet.

### Real geography and globe

The map stays mounted for the entire session. Drag to pan/rotate, wheel or pinch to zoom, double-click to zoom in, and use keyboard arrows or +/−. It supports street-level detail through the complete globe without artificial local bounds. Start in downtown Toronto. Low zoom uses stylized vector geography, colored elevation relief, hillshade and an atmospheric scattering shader on the same globe. One continuous style gradually desaturates to charcoal detailed streets; there is no photographic layer or satellite-to-map transition. Source attributions remain accessible. Large wheel/trackpad gestures now accumulate an explicit zoom target (up to 4.5 levels per event, 150ms settling), while small movements retain precision. Zoom is centre-anchored because around-point easing is unsupported on this globe camera. Pinch remains native at a slightly faster rate.

For fast keyboard inspection, focus the map and use **Home** to frame Earth or **End** to return to downtown Toronto. These shortcuts add no on-screen controls. At close zoom, right-drag or Control-drag tilts/rotates; on touch use two-finger vertical tilt. Shift+Up/Down also changes pitch. Buildings extrude from zoom 14 to 15 using available footprints/heights. Reduced motion removes camera animation. A future timeline can call `flyTo({ longitude, latitude, zoom, duration })` on the controller from `createMemoryMap`; the method stops an in-progress flight before starting another. Coordinates use longitude/latitude, never illustration pixels.

Do not ask for geolocation implicitly. No user location, background tracking or route inference is involved. The starting coordinates are a fixed public city location.

### Map switcher

The top-centre segmented control always shows **My Map** and **Friends**. Selecting either moves the active segment and updates the session scope while preserving the mounted map, geographic camera and zoom. There is no dropdown or expanding card. My Map is selected initially. Friends currently has no shared media or account data; do not populate it with fictional people or memories.

The switcher is a radio group with one selected item and one Tab stop. Arrow keys move between the choices; Home selects My Map and End selects Friends. Focus follows keyboard selection, and reduced motion removes the sliding animation. Scope switching is a local UI foundation, not proof of implemented sharing permissions.

### Profile

The top-right profile button toggles a dark glass card beneath it. It no longer links to the map. From top to bottom:

- **Identity:** a 64px profile photo with a small white edit badge, beside the person's name and @username. Name and username show neutral placeholders ("Your name", "@username") until accounts exist. Tapping the photo opens the device image picker; the chosen image shows for the session only and is not uploaded or saved.
- **Friends:** Add friends, Friend requests (None) and Manage friends (0).
- **Account:** Email (Not linked), Phone number (Not added) and Change password.

Each row opens its own screen inside the same card. The screen slides in from the right, the card eases to the new height, and a round back button (or Escape) returns to where it was opened from, with focus back on the row. Closing the card always resets it to the main view.

- **Add friends:** a username search field. With no account service, every search honestly reports no results and says search will work once accounts are connected.
- **Friend requests:** an empty state ("No requests").
- **Friends (Manage friends):** an empty state with an Add friends button that opens the search screen.
- **Email / Phone number:** a single field with validation; the save button stays disabled until the value is valid. Saving returns to the main view and shows the value in its row. Once set, an Unlink/Remove option appears. Values stay in memory for the session only and are never sent anywhere.
- **Change password:** current, new and confirm fields. New must be at least 8 characters and must match. Submitting clears the fields and says no account service is connected, so nothing changed. Passwords are never stored.

Do not fill these screens with invented people or account details.

### Add chooser

The horizontal glass plus pill opens a black chooser below the existing map UI. The map surface lifts, scales slightly and dims into a rounded card; the phone hardware stays still. Opening stops any active camera animation without replacing the map or changing its current position, zoom or pitch. The profile closes before the chooser opens.

The confirmed choices are **Photos, Note, Audio and Video**. Each uses a filled MingCute icon in a colored pill. Selecting a choice highlights that type and emits an integration event for a later creation flow. It does not open an editor, capture media, launch a file picker, request device permission, upload or save a memory. Those states are the next design pass.

Drag the handle in either direction. Upward movement expands the choice area and option rows; downward movement brings the map back while removing its dimming/subtle blur and greying/fading the options. The handle, card and options follow the pointer continuously. On release, position and recent velocity choose among closed, standard and expanded stops, with mild resistance above full expansion.

Tap the raised map or handle, press Enter on the handle, or press Escape to close. On the handle, ArrowUp expands; ArrowDown returns an expanded tray to standard height, then closes it from standard height. The chooser is modal: focus enters it, Tab/Shift+Tab stay within its controls, and the background is inert until dismissal. Closing restores focus to the plus pill and returns to the same map camera. Reduced motion removes the animated snap/lift/scale transition while retaining direct drag response. There are no hover effects.

### Profile dismissal and keyboard

Click the active trigger again, click outside the card or press Escape to close. Escape returns focus to the trigger. The profile is a nonmodal popover: Tab can move through the panel and closes it on exit; hidden contents are inert. Map gestures are blocked behind an open panel and resume after dismissal. Controls have accessible names and expanded states. The mouse touch circle does not interfere with pointer events; touch keeps native gesture handling.

### Progressive blur and system chrome

The graduated bottom blur and mirrored 76px top blur are decorative and do not intercept clicks, drags, wheel or touch gestures. The top blur stays with the fixed status region and ends before the product controls. Neither changes the camera or adds navigation. Attribution remains readable and interactive above the bottom blur.

### Loading

A small spinner indicates initial map loading. Network/WebGL failures expose a concise retry surface inside the phone. Tile services require Internet access. A relief-tile failure leaves actual vector geography available rather than silently substituting a drawing.

## Future product contracts — deliberately deferred

These remain product requirements, not currently displayed or implemented screens:

- Memories use original dates, places and optional people; photos, text, audio and videos are geographically anchored. The teammate will supply authentic content. Do not reinsert sample artefacts.
- At close zoom show individual memories; at wider zoom let the same objects gather into tactile stacks. Evaluate overlap, representative imagery and thresholds with real data.
- Memory details and creation editors will extend the existing chooser while preserving map context in focused trays. Audio requires explicit playback. Never infer tracked travel routes from sparse memories.
- Timeline is opt-in and operates on individual calendar days, including empty days, beneath a fixed ruler indicator. Default and exit show all dates. An annual cumulative filter is not a substitute.
- Date changes eventually drive interruptible geographic camera transitions, including intercontinental movement. Multiple distant same-day memories need a fit-bounds policy; empty-day camera behaviour, surrounding-memory visibility and long-range date navigation remain open.
- Calendar dates must remain distinct from upload timestamps. Do not convert date-only memories through local-midnight UTC or invent original times. Preserve known original timezones.
- Real map switching updates the same canvas with intentional sharing permissions. The My Map / Friends scope switcher is established; friend/group organization within Friends remains open, and accounts/shared access need a backend.

Typography is Allo Medium in controls and supported Latin geographic labels. Non-Latin glyphs retain Noto fallback.
