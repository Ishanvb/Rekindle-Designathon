# Interaction contracts

## Current implementation: map and creation prototype

The interface includes the real map, My Map / Friends switcher, profile, decorative top/bottom progressive blur and a bottom timeline and right-aligned circular plus entry for four creation flows. No presentation UI exists outside the phone. All 14 authentic media fixtures and eight clearly supplemental demo note/audio fixtures appear as geographic tiles on My Map; a confirmed photo, note, audio or video adds a private session-only tile. The chooser uses decorative sample artwork, while the photo/video editors use a user-authorized local demo library. Building-miniature icons/city-building stacks are removed. The timeline filters exact active days and tile taps open memory detail with explicit playback. Session-memory stacking, full media management and plane flights remain planned. Bottom navigation remains absent.

### Real geography and globe

The map stays mounted for the entire session. Drag to pan/rotate, wheel or pinch to zoom, double-click to zoom in, and use keyboard arrows or +/−. It supports street-level detail through the complete globe without artificial local bounds. Start in downtown Toronto. Low zoom uses stylized vector geography, colored elevation relief, hillshade and an atmospheric scattering shader on the same globe. The active natural globe develops into the team’s cartoon street city; a separate dark night style remains available. Real-time sun shading, sky and city details share the same globe, with no photographic layer or satellite transition. Source attributions remain accessible. Large wheel/trackpad gestures now accumulate an explicit zoom target (up to 4.5 levels per event, 150ms settling), while small movements retain precision. Zoom is centre-anchored because around-point easing is unsupported on this globe camera. Pinch remains native at a slightly faster rate.

For fast keyboard inspection, focus the map and use **Home** to frame Earth or **End** to return to downtown Toronto. These shortcuts add no on-screen controls. At close zoom, right-drag or Control-drag tilts/rotates; on touch use two-finger vertical tilt. Shift+Up/Down also changes pitch. Buildings extrude from zoom 14 to 15 using available footprints/heights. Reduced motion removes camera animation. Timeline integration can call `flyTo({ longitude, latitude, zoom, duration })` on the controller from `createMemoryMap`; the method stops an in-progress flight before starting another. Coordinates use longitude/latitude, never illustration pixels.

Do not ask for geolocation implicitly. No device location, background tracking or route inference is involved. The starting coordinates and My Map’s blue self-location dot use a fixed public demo location.

### Map switcher

The top-centre segmented control always shows **My Map** and **Friends**. Selecting either moves the active segment and updates the session scope while preserving the mounted map, geographic camera and zoom. There is no dropdown or expanding card. My Map is selected initially. Friends currently has no shared memory/account backend; it contains the teammate’s explicitly labelled demo people-location feature. My Map contains personal memories/places and the blue demo self-location dot. Friend/self avatar pins, clusters and people sheets remain exclusive to Friends.

The switcher is a radio group with one selected item and one Tab stop. Arrow keys move between the choices; Home selects My Map and End selects Friends. Focus follows keyboard selection, and reduced motion removes the sliding animation. Scope switching is a local UI foundation, not proof of implemented sharing permissions.

### Profile

The top-right profile button toggles a dark glass card beneath it. It no longer links to the map. From top to bottom:

- **Identity:** a 64px profile photo with a small white edit badge, beside the person's name and @username. Name and username show neutral placeholders ("Your name", "@username") until accounts exist. Tapping the photo opens a Profile photo screen in the card: a large preview, then Take photo, Choose from library and (only when a photo is set) Remove photo, in the usual iOS order. Take photo asks for the front camera on phones; desktop browsers fall back to a file picker. Choosing or removing a photo returns to the main view. The image shows for the session only and is not uploaded or saved.
- **Friends:** Add friends, Friend requests (None) and Manage friends (0).
- **Account:** Email (Not linked), Phone number (Not added) and Change password.

Each row opens its own screen inside the same card. The screen slides in from the right, the card eases to the new height, and a round back button (or Escape) returns to where it was opened from, with focus back on the row. Closing the card always resets it to the main view.

- **Add friends:** a username search field. With no account service, every search honestly reports no results and says search will work once accounts are connected.
- **Friend requests:** an empty state ("No requests").
- **Friends (Manage friends):** an empty state with an Add friends button that opens the search screen.
- **Email / Phone number:** a single field with validation; the save button stays disabled until the value is valid. Saving returns to the main view and shows the value in its row. Once set, an Unlink/Remove option appears. Values stay in memory for the session only and are never sent anywhere.
- **Change password:** current, new and confirm fields. New must be at least 8 characters and must match. Submitting clears the fields and says no account service is connected, so nothing changed. Passwords are never stored.

Do not fill these screens with invented people or account details.

### Live location sharing

My Map hides friend/self avatar pins, clusters, callouts and people sheets; the only location indicator there is a blue dot for the simulated self position, with a white edge and gentle ripple. Switching back closes an open location sheet. Beginning memory creation selects My Map and keeps Friends avatar overlays hidden. Scope changes fade memory tiles out and spring people markers in; animate children without disturbing MapLibre’s geographic transforms.

Find My / Life360-style avatar pins appear **only while Friends is selected**. Fallback avatars use the same filled person icon on a dark surface, with a distinct accent colour per person. A rounded tail continues the outline down to the exact spot. Markers pulse softly while live (updated within the last minute), show no pulse when stale, and retain clear paused/stale status. The self avatar can use a selected profile photo.

**Clusters.** Nearby avatars gather into a horizontal row with each person’s dark, accented icon visible. Large groups show a few avatars followed by +N for the remaining members; the accessible name identifies the full group. Zooming in or tapping the group separates the people at their own positions. A person whose sheet is open is never collapsed.

**Selecting someone** shows a callout above their marker (name, live dot or update time) and eases the camera to street level (zoom 15, on the zoom tilt curve) with them centred between the top controls and the sheet, leaving surrounding streets and buildings visible. A compact sheet rises from the bottom:

- **A friend:** avatar, name with a "Demo" tag and close button; one line with Live / update time / "Not sharing · seen …", distance from you, and a battery icon with percentage; their street address; and a **Map to [name]** button that opens directions to the exact coordinates in Apple Maps on Apple devices, Google Maps elsewhere (new tab).
- **You:** status line (Sharing live / Sharing off), your address and a Share My Location switch. Off greys your marker. The sheet's size never changes when toggling.

Close with ×, Escape (focus returns to the marker), the grabber (tap or drag down), or a tap on empty map. Opening the profile or the add tray closes it. Live demo friends drift a few metres every 3 seconds; times refresh without stealing focus.

Data: friends come from the labelled fixture `src/demo-friends.js`; your position is a fixed simulated spot downtown. No device location is read and nothing is sent anywhere.

### Add chooser and split view

The bottom-right circular glass plus button opens a black chooser below the existing map UI. The map surface lifts and scales slightly into a rounded card; the phone hardware stays still. Opening stops active camera animation without replacing the map. The profile closes before the chooser opens. The map stays clear and undimmed in every creation state, superseding the original dim/blur behavior.

The confirmed choices are **Photos, Note, Audio and Video**. Each uses a tilted rounded-square media tile with a white frame: illustrated photo preview, cropped note writing, waveform or video preview/play symbol. Labels provide accessible names. Selecting a choice replaces the rows with its editor; it no longer ends at a type-selection highlight.

Drag the handle up to expand the lower area or down to dismiss. The handle, card and choices follow continuously; options fade/desaturate as they retreat while the map remains undimmed. Release uses position and recent velocity to settle. Preserve handle keyboard equivalents, Escape, focus entry and focus return. The Location stage keeps the upper map usable for placement rather than a dismiss backdrop. Final review locks map panning until Back/Edit location returns to Location. Focus management includes the map only when it is an active part of the task. Reduced motion removes animated snap/lift/scale travel while retaining direct drag response. There are no hover effects.

### Photo and video library

Use a 16px centred title and an icon-only Back button with an accessible name. No Cancel action is shown; Back returns through the flow, and the handle/Escape still dismiss it. The gallery clips its scrolling content within the viewport, with solid-backed progressive blur/fades at the top/bottom when more content lies past that edge. Thumbnails must not leak behind the header or action controls. Selection outlines/checks remain within each thumbnail. Video duration is plain white text over a soft blurred corner wash.

Photos opens 12 authentic team photos before 32 supplemental stock images. A selected image gets a visible and accessible selection state; Choose Photo leads to Location. Video uses the same flow with two authentic team clips before three supplemental stock clips, all with posters. Keep playback deliberate. Videos are added whole; there is no trim step.

Authentic entries use the team’s place mapping. Resolve their date from available capture metadata or, when absent, the current local upload/add day with `dateSource: 'upload-day'`. The composer has no date editing; do not add a missing-metadata gate. **Open:** without editing, a note or an old photo lacking metadata gets today's date as its experience date, which conflicts with PRODUCT's rule that original experience dates stay separate from upload dates. Stock entries use approximate location/date metadata marked as demo. Notes/audio created now may default to today. Selection can move the map to that proposed location, but the interface must not imply GPS was detected or that the device photo library was read. A capture date is identified as metadata-derived only when extraction actually supplied it. The source location is an example to confirm or adjust, not proof of an exact camera position. The library and licenses are documented in `assets/demo/README.md`.

### Note and audio

Note opens a simple textarea. Empty or whitespace-only notes cannot advance; nonempty text leads to Location. No upload or network request is involved.

Audio starts idle. Only explicit Record requests microphone access and starts `MediaRecorder`. While recording it shows a dot-grid decibel meter, the elapsed time and three controls: × cancel, a red **Stop listening** and pause/resume. A live transcript (browser Web Speech API) rolls up and fades under the timer. Stopping releases the microphone and opens a review with × discard, **Continue** and ▶ play; playback is explicit. Continue hands the finished recording and transcript to Location. Pausing freezes the meter and active-time count. Permission denial, unavailable devices and unsupported APIs need an honest recoverable state, not a simulated success. Leaving the recorder releases its stream and discards unfinished capture. **Privacy (open):** live transcription uses the browser's speech service. Chrome sends audio to Google, and Safari may use Apple's servers. That runs against "private by default"; the team must decide on a notice, opt-in or removal. The memory viewer doesn't show transcripts yet.

### Location and addition

All four media types converge on **Location**. The upper map remains clear and interactive. Photo/video begin at their assigned place or sample coordinates; notes/audio use a proposed map position. Search for a place or pan beneath the fixed white dot and white pill with a black place name. The draft does not show a photo tile. Choose location confirms the geographic point and advances.

Place search uses Photon’s public OpenStreetMap-based geocoder. Typed queries are debounced approximately 700ms; reverse lookup is throttled after map movement. Search queries and chosen coordinates are sent to Photon, while media and note content stay local. Handle stale responses, empty results and network failures honestly. No device geolocation is requested.

**Choose location** places the memory immediately: the tile flies in from the draft marker and the tray closes. There is no final review, trim or date editing. The date comes from capture metadata, or today when there is none (see the open note above); stock dates remain demo values. Date-only values remain `YYYY-MM-DD`. Store `addedAt` independently from `experienceDate`.

Adding creates a private session-only tile on My Map, following a continuous approximately 1.5-second arc with spring settling. Remove the earlier spin and held central pose. Reduced motion removes travel. The map returns from split view with the tile retained for the session; the seeded media tiles remain available at all zoom levels and the timeline follows the current selection. Refresh clears new additions and recordings, then restores all 14 authentic media fixtures and eight supplemental note/audio fixtures. Stock photos/videos are never seeded automatically. People-avatar overlays stay in Friends; My Map’s self dot is simulated. Stacking, media management, uploads, persistent saving and sharing remain deferred.

### Profile dismissal and keyboard

Click the active trigger again or click outside the card to close. Escape goes back from a profile sub-screen; at the main view it closes the card and returns focus to the trigger. The profile is a nonmodal popover: Tab can move through the panel and closes it on exit; hidden contents are inert. Map gestures are blocked behind an open panel and resume after dismissal. Controls have accessible names and expanded states. The mouse touch circle does not interfere with pointer events; touch keeps native gesture handling.

### Progressive blur and system chrome

The graduated bottom blur and mirrored 76px top blur are decorative and do not intercept clicks, drags, wheel or touch gestures. The top blur stays with the fixed status region and ends before the product controls. Neither changes the camera or adds navigation. Attribution remains readable and interactive above the bottom blur.

### Place view (design pass)

On My Map, tap a place's **photo tile** (the team's authentic media tile, e.g. the STC team photo) to open its place view, if that place has entries. In one shared 0.56s motion:
- the tile grows to 2.4×;
- the camera eases to the tilted place framing, carrying the tile upward;
- the sheet rises from the bottom.

Back reverses all three. Reduced motion removes the motion. The tile is keyboard-focusable (Enter/Space). Tapping the place's real 3D building also opens it, without a tile to grow. Today only **STC** (`stc-waterloo`) has entries. The tap matches when the building's outline contains the place's coordinate. Other buildings do nothing. The view frames the building above a dark sheet, headed by the experience count and a static "Recent" label, listing that place's experiences as date and title rows, newest first. The switcher, profile and plus pill are hidden. The top-left glass **Back to map** button, or Escape, closes the view and restores the exact previous camera and padding. Focus moves to Back on opening. `?screen=place` opens STC directly for design review. Tapping an entry row opens its **entry page**. When the place was opened from its photo tile and the entry has a photo, a framed copy of the enlarged map tile expands, untilting, into the page's photo frame (0.52s). Meanwhile the page backdrop fades in and the header, time/play row and annotation blur in. Entries without a photo just blur in. Reduced motion shows the page immediately. Returning is instant. The page itself is, an opaque dark page over the map, following the user's entry mockup:
- Header: the filled MingCute back icon, the date centred, and the place's building artwork (the same render source as the map miniature) at top right.
- Body: the photo in a white frame, then the original time, a round play control, then the annotation.

The return arrow, or Escape, goes back to the sheet and returns focus to that row. A second Escape closes the place view. Entries without a photo or time show only their text. Tapping the round play control toggles it to a pause symbol and back (`aria-pressed`). This is visual state only: no entry has audio yet, so nothing plays. Audio never autoplays.

**Not wired:** entry-page transitions, sorting, sheet dragging and audio playback.

### Loading

A small spinner indicates initial map loading. Network/WebGL failures expose a concise retry surface inside the phone. Tile services require Internet access. A relief-tile failure leaves actual vector geography available rather than silently substituting a drawing.

## Demo build: places, memories, timeline, flights

These contracts drive the in-progress demo. Build specifics are in [CLAUDE.md](../CLAUDE.md) §7–9.

### Geographic memory tiles

Show the seeded authentic photo/video tiles, supplemental demo note/audio tiles and new memory tiles at every zoom, anchored to their own coordinates and filtered by the timeline’s exact selected date. Building-miniature icons, city-building stacks and footprint replacement are removed. This does not remove the underlying 3D map buildings. Decorative trees are also removed; static windows, lampposts and crosswalks remain.

### Memory detail

Tapping a memory opens a compact bottom card with its content, place and experience date. Notes are readable; photos show their image; audio and video have explicit playback controls and never autoplay. Supplemental fixtures show Demo provenance. Close the card and stop playback when map scope changes, the timeline selects another date, or creation starts. Preserve focus return and Escape dismissal. The viewer uses the existing map and does not expose the removed building icons.

### Active-day timeline

The rail shares the bottom row with a circular plus button at the right, over a darker backdrop for contrast. A long gold/yellow stem stays fixed in the rail’s centre, with All, Today or the selected date above it. The right edge progressively blurs/fades as it approaches the plus button. The initial state and rightmost endpoint are **All**, showing every memory.

Scrubbing left from All moves into the recent active days. Only dates with memories are selectable; compact, nonselectable dots/short stems represent inactive spans so long gaps do not require endless scrolling. Do not show gap text on the rail; retain the duration in accessible descriptions. The selected day shows **only** memories whose experienceDate matches, not a cumulative set or dimmed surrounding dates. While filtering, a larger white Go back to All button with black text and a filled MingCute undo icon resets the rail and restores every memory.

Pointer dragging tracks directly, then settles to an active date with restrained momentum. Wheel and keyboard navigation are alternatives; Home/End reach the endpoints. Announce the selected date and count. Update memory visibility while scrubbing, but fit the selected day’s geographic points only after the rail settles. If zoom is below 6, preserve that globe-scale zoom instead of diving into street level. Interrupt old camera movement on a new selection or map gesture; do not queue flights or move the camera every frame. Reduced motion removes inertial/camera travel. This replaces the earlier empty-day stop and quiet-day message design. At globe zoom, moving the ruler also advances or reverses an art-directed sunlight phase; it does not reconstruct the capture time or historical astronomical lighting. Returning to All restores real-time sunlight.

The default collection contains 14 authentic photo/video fixtures plus six illustrative notes and two synthetic sample voice memos. Authentic assets retain capture metadata or their current upload-day fallback. Supplemental notes/audio have explicit scenario dates and Demo provenance; they are not Eshan’s historical writing, recordings or travel dates.

### Planned city change flight
When the selected day's city differs from the city in view, the camera pulls out to the globe, a small plane flies along a thin dashed great-circle arc between the two cities, the arc fades, and the camera settles on the new city's places (about 6 s total). It connects cities only, never street routes, because the trip is real (DECISIONS). Any new day selection, timeline exit or map gesture interrupts it and the camera jumps to the target; transitions never queue. With reduced motion the camera jumps directly with no plane or arc.

## Future product contracts — deliberately deferred

These remain product requirements beyond the current prototype:

- The production memory model uses original dates, places and optional people. Session artefacts keep an experience date separate from addedAt (not editable in the composer); authentic team photos/videos are integrated, while mixed-media records remain deferred. User-authorized demo media must remain identified as sample content.
- At close zoom show individual memories; at wider zoom let the same objects gather into tactile stacks. Evaluate overlap, representative imagery and thresholds with real data.
- Full media management and persistent creation will extend the current tap viewer/session flow while preserving map context. Audio requires explicit playback. Never infer tracked travel routes from sparse memories. City-to-city plane flights remain deferred.
- Keep exact-day filtering and All reset as timeline navigation evolves. Explore faster long-range navigation and dense same-day geography without turning missing dates into selectable stops or making the filter cumulative.
- Calendar dates must remain distinct from upload timestamps. Do not convert date-only memories through local-midnight UTC or invent original times. Preserve known original timezones.
- Real map switching updates the same canvas with intentional sharing permissions. The My Map / Friends scope switcher is established; friend/group organization within Friends remains open, and accounts/shared access need a backend.

Typography is Allo Medium in controls and supported Latin geographic labels. Non-Latin glyphs retain Noto fallback.
