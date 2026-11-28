# Interaction contracts

## Current implementation: map foundation

Implemented on `main`: the real map, My Map / Friends switcher, profile, decorative top/bottom progressive blur and a bottom plus entry for the add chooser, described below. No presentation UI exists outside the phone. The **demo build** (next section) adds places, memories, the detail tray, timeline and flights. Creation editors and bottom navigation remain absent.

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

## Demo build: places, memories, timeline, flights

These contracts drive the in-progress demo. Build specifics are in [CLAUDE.md](../CLAUDE.md) §7–9.

### Places as miniatures
Each visited place is shown on the map as an AI-made architectural miniature of its building, standing on its real coordinate and facing the camera, with up to three of its memory thumbnails peeking behind at slight rotations. Miniatures grow with zoom within a bounded range. Below about zoom 9, a city's places gather into one city stack (hero miniature in front, others fanned behind, a count). Zooming in separates them again with the same objects, not a swapped-in pin. Tapping a city stack flies to that city. Each miniature and stack is a keyboard-focusable button with the place name and memory count. Markers on the far side of the globe are hidden.

### Building detail tray
Tapping a miniature opens a tray from the bottom with the map still visible: the miniature large at the top, then name, city and date(s), then that place's memories in date order. Photos enlarge on tap, videos play inline with explicit controls and a poster, voice memos play only on tap and show progress and duration, and journal entries show as text. The tray has a title and close control. Escape and backdrop tap dismiss it, focus moves in and stays contained, and closing returns focus to the miniature.

### Daily timeline
Opt-in. It shows individual calendar days, including empty days, beneath a fixed centre indicator. Arrows step a day, and a date jump allows long moves. The selected date and memory count are announced. Places without a memory on the selected day dim, and that day's places are emphasised. On a same-city day the camera fits that day's places. On an empty day the camera stays and a quiet-day message appears. Exiting restores all dates and full opacity. Scrubbing is debounced, so the camera moves once the ruler settles.

### City change flight
When the selected day's city differs from the city in view, the camera pulls out to the globe, a small plane flies along a thin dashed great-circle arc between the two cities, the arc fades, and the camera settles on the new city's places (about 6 s total). It connects cities only, never street routes, because the trip is real (DECISIONS). Any new day selection, timeline exit or map gesture interrupts it and the camera jumps to the target; transitions never queue. With reduced motion the camera jumps directly with no plane or arc.

## Future product contracts — deliberately deferred

These remain product requirements, not currently displayed or implemented screens:

- Memories use original dates, places and optional people; photos, text, audio and videos are geographically anchored. Use only authentic team content (CLAUDE.md §5). Do not reinsert stock or invented artefacts.
- At close zoom show individual memories; at wider zoom let the same objects gather into tactile stacks. Evaluate overlap, representative imagery and thresholds with real data.
- Memory details and creation editors will extend the existing chooser while preserving map context in focused trays. Audio requires explicit playback. Never infer tracked travel routes from sparse memories; the only connection drawn is the city-to-city flight above.
- Timeline is opt-in and operates on individual calendar days, including empty days, beneath a fixed ruler indicator. Default and exit show all dates. An annual cumulative filter is not a substitute.
- Date changes eventually drive interruptible geographic camera transitions, including intercontinental movement. The demo uses fit-bounds for same-day places, a still camera on empty days and dimmed surrounding places (provisional); long-range date navigation beyond the date jump remains open.
- Calendar dates must remain distinct from upload timestamps. Do not convert date-only memories through local-midnight UTC or invent original times. Preserve known original timezones.
- Real map switching updates the same canvas with intentional sharing permissions. The My Map / Friends scope switcher is established; friend/group organization within Friends remains open, and accounts/shared access need a backend.

Typography is Allo Medium in controls and supported Latin geographic labels. Non-Latin glyphs retain Noto fallback.
