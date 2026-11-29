# Interaction contracts

## Current implementation: map and creation prototype

The interface includes the real map, My Map / Friends switcher, profile, decorative top/bottom progressive blur, a full-width timeline above a bottom row with profile left, My Map / Friends centre and circular plus right. No presentation UI exists outside the phone. All 14 authentic media fixtures and eight clearly supplemental demo note/audio fixtures appear as geographic tiles on My Map; a confirmed photo, note, audio or video adds a private session-only tile. The chooser uses decorative sample artwork, while the photo/video editors use a user-authorized local demo library. Building-miniature icons/city-building stacks are removed. The timeline filters exact experience days while continuously traversing every calendar day and tile taps open memory detail with explicit playback. Overlapping memories form tactile stacks; full media management and a separate plane-icon presentation remain planned. Bottom navigation remains absent.

### Real geography and globe

The map stays mounted for the entire session. Drag to pan/rotate, wheel or pinch to zoom, double-click to zoom in, and use keyboard arrows or +/−. It supports street-level detail through the complete globe without artificial local bounds. Start in downtown Toronto. Low zoom uses stylized vector geography, colored elevation relief, hillshade and an atmospheric scattering shader on the same globe. The default palette blends rich blue/green world geography gradually into dark slate streets, blue-grey plain 3D buildings and teal parks. The natural day palette remains an optional asset. Hide country/global labels at globe zoom while retaining borders; local area names return closer to the map. Real-time sun shading, sky and base 3D map buildings share the same globe, with no photographic layer or satellite transition. Source attributions remain accessible. Large wheel/trackpad gestures now accumulate an explicit zoom target (up to 4.5 levels per event, 150ms settling), while small movements retain precision. Zoom is centre-anchored because around-point easing is unsupported on this globe camera. Pinch remains native at a slightly faster rate.

For fast keyboard inspection, focus the map and use **Home** to frame Earth or **End** to return to downtown Toronto. These shortcuts add no on-screen controls. At close zoom, right-drag or Control-drag tilts/rotates; on touch use two-finger vertical tilt. Shift+Up/Down also changes pitch. Buildings extrude from zoom 14 to 15 using available footprints/heights. Reduced motion removes camera animation. Timeline following uses native center-only `jumpTo` with `timelineFollow` event data, retaining apparent magnification and interrupting on manual map input. The controller’s `flyTo` remains available for other flows, such as creation previews. Coordinates use longitude/latitude, never illustration pixels.

Do not ask for geolocation implicitly. No device location, background tracking or route inference is involved. The starting map coordinates are a fixed public location; My Map’s blue self dot uses explicitly synthetic public-place history, with the latest point shown in All.

### Map switcher

The bottom-centre segmented control always shows **My Map** and **Friends**. Selecting either moves the active segment and updates the session scope while preserving the mounted map, geographic camera and zoom. There is no dropdown or expanding card. My Map is selected initially. Friends currently has no shared memory/account backend; it contains the teammate’s explicitly labelled demo people-location feature. My Map contains personal memories/places and the blue demo self-location dot. Friend/self avatar pins, clusters and people sheets remain exclusive to Friends.

The switcher is a radio group with one selected item and one Tab stop. Arrow keys move between the choices; Home selects My Map and End selects Friends. Focus follows keyboard selection, and reduced motion removes the sliding animation. Scope switching is a local UI foundation, not proof of implemented sharing permissions.

### Profile

The bottom-left profile button opens a dark glass card upward above the bottom controls. It no longer links to the map. From top to bottom:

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

My Map hides friend/self avatar pins, clusters, callouts and people sheets; the only location indicator there is a blue dot for the selected synthetic history position (latest in All), with a white edge and gentle ripple. Switching back closes an open location sheet. Beginning memory creation selects My Map and keeps Friends avatar overlays hidden. Scope changes fade memory tiles out and spring people markers in; animate children without disturbing MapLibre’s geographic transforms.

Find My / Life360-style avatar pins appear **only while Friends is selected**. Fallback avatars use the same filled person icon on a dark surface, with a distinct accent colour per person. A rounded tail continues the outline down to the exact spot. Markers pulse softly while live (updated within the last minute), show no pulse when stale, and retain clear paused/stale status. The self avatar can use a selected profile photo.

**Markers and clusters.** Each person is a plain 42px circle (accent ring, dark fill, avatar) centred on their spot, with no pin tail. Nearby people collapse into one circle of exactly the same size, holding miniature faces: two side by side, three in a triangle, four in a 2×2 square, and past four the fourth slot reads +N for everyone not pictured. The accessible name lists the whole group. Tapping the cluster zooms to fit its members (repeat to split tighter groups); if they share one spot or the map is already at street level, a list of the group opens instead. Zooming in also separates them. A person whose sheet is open is never collapsed.

**Selecting someone** shows a callout above their marker (name, live dot or update time) and eases the camera to street level (zoom 15, on the zoom tilt curve) with them centred between the top controls and the sheet, leaving surrounding streets and buildings visible. A compact sheet rises from the bottom:

- **A friend:** avatar, name with a "Demo" tag and close button; one line with Live / update time / "Not sharing · seen …", distance from you, and a battery icon with percentage; their street address; and a **Map to [name]** button that opens directions to the exact coordinates in Apple Maps on Apple devices, Google Maps elsewhere (new tab).
- **You:** status line (Sharing live / Sharing off), your address and a Share My Location switch. Off greys your marker. The sheet's size never changes when toggling.

Close with ×, Escape (focus returns to the marker), the grabber (tap or drag down), or a tap on empty map. Opening the profile or the add tray closes it. Live demo friends drift a few metres every 3 seconds; times refresh without stealing focus.

Data: friends come from the labelled fixture `src/demo-friends.js`; the personal blue dot follows synthetic daily history and ends at the Science Teaching Complex in Waterloo. Friends fixtures remain separate simulated people. No device location is read and nothing is sent anywhere.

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

Adding creates a private session-only tile on My Map, following a continuous approximately 1.5-second arc with spring settling. Remove the earlier spin and held central pose. Reduced motion removes travel. The map returns from split view with the tile retained for the session; the seeded media tiles remain available at all zoom levels and the timeline follows the current selection. Refresh clears new additions and recordings, then restores all 14 authentic media fixtures and eight supplemental note/audio fixtures. Stock photos/videos are never seeded automatically. People-avatar overlays stay in Friends; My Map’s self dot is simulated. Media management, uploads, persistent saving and sharing remain deferred.

### Profile dismissal and keyboard

Click the active trigger again or click outside the card to close. Escape goes back from a profile sub-screen; at the main view it closes the card and returns focus to the trigger. The profile is a nonmodal popover: Tab can move through the panel and closes it on exit; hidden contents are inert. Map gestures are blocked behind an open panel and resume after dismissal. Controls have accessible names and expanded states. The mouse touch circle does not interfere with pointer events; touch keeps native gesture handling.

### Progressive blur and system chrome

The graduated top and bottom blur layers are decorative and do not intercept clicks, drags, wheel or touch gestures. A dark wash extends from the very top behind the status bar; the matching bottom wash backs the timeline and profile/switcher/add row. Neither changes the camera or adds navigation. Attribution remains readable and interactive above the bottom blur.

### Place view (design pass)

On My Map, tap any memory tile pinned to a place (e.g. the STC team photo, Kinton Ramen, Palm Green) to open that place's view, listing every personal memory there, or STC's hand-written entries. Tapping another place's tile while a place is open switches to it without closing the sheet. In one shared 0.56s motion:
- the tile (or same-place stack) grows to 2.8×, starting in the same frame as the sheet;
- the camera eases to the tilted place framing, carrying the tile upward;
- the sheet rises from the bottom.

Back reverses all three. Reduced motion removes the motion. The tile is keyboard-focusable (Enter/Space). Tapping the place's real 3D building also opens it, without a tile to grow. Today only **STC** (`stc-waterloo`) has entries. The tap matches when the building's outline contains the place's coordinate. Other buildings do nothing. The view frames the building above a dark sheet, headed by a grabber, the experience count and a static "Sort" label, listing that place's experiences as date and title rows, newest first. The switcher, profile and plus pill are hidden. Drag the sheet's grabber or header down past about 110px (or flick it, or tap the grabber) to collapse it and leave the place; shorter drags spring back. The top-left glass **Back to map** button, or Escape, closes the view and restores the exact previous camera and padding. Focus moves to Back on opening. `?screen=place` opens STC directly for design review. Tapping an entry row opens its **entry page**. When the place was opened from its photo tile and the entry has a photo, a framed copy of the enlarged map tile expands, untilting, into the page's photo frame (0.52s). Meanwhile the page backdrop fades in and the header, time/play row and annotation blur in. Entries without a photo just blur in. Reduced motion shows the page immediately. The row under the photo reads play · voice line · time. Pressing play plays the entry's recording, if it has one, and the line scrolls left, rising and falling with the voice's pitch. Entries without a recording keep a flat line. The Flat pill appears only after the photo is moved, and hides once it is flat. Double-tap or F tilts it back. Returning reverses it: the print flies back into its map tile while the page blurs out. On the entry page the photo is a movable two-sided print. Drag turns or spins it, pinch or scroll resizes it, two fingers twist and pan, and a double-tap or the Flat/Tilt pill lays it flat. Keyboard: arrows, +/−, F/Enter and 0. The page itself is, an opaque dark page over the map, following the user's entry mockup:
- Header: the filled MingCute back icon, the date centred, and the place's building artwork (the same render source as the map miniature) at top right.
- Body: the photo in a white frame, then the original time, a round play control, then the annotation.

The return arrow, or Escape, goes back to the sheet and returns focus to that row. A second Escape closes the place view. Entries without a photo or time show only their text. Tapping the round play control toggles it to a pause symbol and back (`aria-pressed`). This is visual state only: no entry has audio yet, so nothing plays. Audio never autoplays.

**Not wired:** entry-page transitions, sorting, sheet dragging and audio playback.

### Loading

A small spinner indicates initial map loading. Network/WebGL failures expose a concise retry surface inside the phone. Tile services require Internet access. A relief-tile failure leaves actual vector geography available rather than silently substituting a drawing.

## Demo build: places, memories, timeline, flights

These contracts drive the in-progress demo. Build specifics are in [CLAUDE.md](../CLAUDE.md) §7–9.

### Geographic memory tiles

Show the seeded authentic photo/video tiles, supplemental demo note/audio tiles and new memory tiles at every zoom, anchored to their own coordinates and filtered by the timeline’s exact selected date. Building-miniature icons, city-building stacks and footprint replacement are removed. This does not remove the underlying 3D map buildings. Custom street decoration is removed with src/city.js and src/trees.js: no trees, windows, lampposts or crosswalks. Plain real map building geometry remains.

### Memory detail

Overlapping memory tiles gather into tactile stacks. Tapping a stack centres the group and zooms straight to the level where it breaks into at least two groups, so one tap always separates it (never a small zoom that needs a second tap); memories at the same coordinates fan out at street zoom. Only tapping an individual tile opens a compact bottom card with its content, place and experience date. Notes are readable; photos show their image; audio and video have explicit playback controls and never autoplay. Supplemental fixtures show Demo provenance. Close the card and stop playback when map scope changes, the timeline selects another date, or creation starts. Preserve focus return and Escape dismissal. The viewer uses the existing map and does not expose the removed building icons.

### Continuous daily timeline and demo location history

The timeline spans the width of the phone immediately above the bottom profile/switcher/add row. Its actual marks grow taller/wider and blend grey-to-gold at the centre, then return to grey as they leave; no fixed overlay or hidden tick is used. On Friends, the timeline stays visible but static: parked on the All dot with the All label, with no hints or input; switching back to My Map restores the exact date and ruler position. **All is the right-end dot.** All is a 4px white dot at the far right of the ruler with a white All label, showing every memory and the latest demo self position. Dated selections use a large (34px) gold centre tick and a gold label.

**Tick look.** All day ticks share one height (10px; between-day marks 7px); memory counts do not change tick size. Tick heights rise exponentially toward the centre: almost unchanged until the 3–4 nearest marks, then spiking sharply into the large gold centre tick. Any mark under the centre, day or in-between subdivision, takes the gold centre while dragging; releasing on a subdivision snaps to the nearest day. As the centre reaches All the swell fades and All stays a dot. The rail fades at its edges. No Go back to All button remains.

The tape follows the finger: dragging right brings earlier days to the centre, dragging left later ones; marks beyond the All dot are small round dots. Every calendar day appears at equal spacing, including dates without memories; continuous timestamps interpolate between them. Use quiet dots/short stems without gap wording. The selected day shows only matching experienceDate records, never a cumulative set or dimmed surrounding dates. A tap/click on the ruler without dragging on a date jumps to All (restoring every memory, clearing the historical trail and returning the dot to its latest demo position) without moving the map camera; a tap at All jumps back to the date you were just on (the latest day if none). Corner hints show where a tap goes: "All →" at the top right on a date, "← <date>" at the top left at All; both hints are tappable. Jumps publish only their destination. The date label still opens the date picker; it does not trigger reset.

Pointer dragging tracks directly, then settles with restrained momentum. Wheel and keyboard navigation are alternatives; Home reaches the first day, End and Escape go to All, Enter/Space toggle between the date and All, and the date label allows a date jump. Announce date and count, including zero-memory days. Present the historical dot and trail through one interruptible, finite smoothing loop. Use movement distance along cached roads/great circles while seeking so long stationary dwells do not cause a pause followed by a sudden leap. Settle at the exact requested time and location; reduced motion applies them immediately. Follow the presented moving dot throughout scrubbing with native center-only jumpTo tagged timelineFollow, preserving apparent magnification at all scales, including globe latitude compensation. Never fitBounds or flyTo for timeline selection. A new selection or map gesture interrupts old movement; transitions never queue. Reduced motion removes inertial/camera travel.

At globe zoom, sunlight uses the astronomical subsolar position for the timestamp currently presented by the moving historical dot, including time of day and season. It follows displayed time rather than an unsmoothed scrub target. Continuous traversal of 24 hours produces a full westward turn; noon-to-noon jumps return to nearly the same orientation. A bounded low-pass follows partial turns, compresses skipped revolutions on large/fast jumps and finishes without an idle loop. Forty-eight subtle twilight caps preserve overall darkness and remain clipped at the date line and poles. Reduced motion applies the selected position immediately; All restores actual current sunlight. The itinerary timestamps are fictional and do not establish authentic capture times.

`src/demo-location-history.js` supplies a deterministic fictional sequence from August 12 through today: Toronto, an 8-hour overnight flight arriving in Barcelona August 14, Barcelona through September 19, a 9-hour flight arriving Delhi September 20, a 14-hour return flight October 4, Toronto, then a two-hour drive to Waterloo for yesterday/today. It includes every day, three public-place visits on ordinary days and overnight dwells. UTC timestamps are scenario values, independent of authentic media capture dates. No device location is read.

The blue dot follows cached OpenStreetMap road/path routes for walking and driving, advancing by distance along each polyline. Those routes are obtained with Valhalla during offline fixture preparation; playback does not call a routing service. Flights use raised great-circle arcs with a blue dot, without a plane icon. Altitude is exaggerated at globe scale for readability; it is not an actual flight trace. The custom layer shares the existing MapLibre WebGL context and has no idle repaint loop. A recent 72-hour trail provides context without displaying the whole trip at once. Older segments fade by age, and each segment fades from a transparent tail toward its brighter blue head. The map geometry is real; the stops, travel modes and timestamps remain an illustrative scenario, not evidence of actual travel. Empty-memory days still have location history. The latest demo position is the Science Teaching Complex in Waterloo.

The memory collection contains 14 authentic photo/video assets plus six illustrative notes and two synthetic sample voice memos. Initial map records use explicit fictional trip dates aligned to matching public-place history visits; the viewer labels them Demo date. `sourceExperienceDate` and `sourceDateSource` preserve prior metadata/upload-day values separately. Authentic provenance remains team, and the gallery’s capture-date handling stays unchanged. For the unconfirmed 77 Mutual Street photo, keep city precision; nearby demo time does not establish its building location. Supplemental writing/audio and all travel timestamps remain demo content, never Eshan’s historical writing, recordings or GPS traces.

## Future product contracts — deliberately deferred

These remain product requirements beyond the current prototype:

- The production memory model uses original dates, places and optional people. Session artefacts now include an editable experience date separate from addedAt; authentic team photos/videos are integrated, while mixed-media records remain deferred. User-authorized demo media must remain identified as sample content.
- Refine existing memory stacks, same-location fans and zoom thresholds with larger authentic collections; preserve each tile’s identity and exact-day visibility.
- Full media management and persistent creation will extend the current tap viewer/session flow while preserving map context. Audio requires explicit playback. Never infer tracked travel routes from sparse memories. A separate plane-icon presentation remains deferred; the synthetic historical dot already moves along great-circle flight legs.
- Keep continuous daily/time navigation, exact-day memory filtering and All reset as navigation evolves. Explore faster long-range navigation and dense same-day geography without removing empty-memory days or making the filter cumulative.
- **Open (merge note, 2026-11-28):** Raghav's branch makes the experience date editable in review; rekindle-designathon-ea's composer change removed the review page (Choose location now places the memory directly), so the date may no longer be editable in the composer. Team to confirm which flow stands.
- Calendar dates must remain distinct from upload timestamps. Do not convert date-only memories through local-midnight UTC or invent original times. Preserve known original timezones.
- Real map switching updates the same canvas with intentional sharing permissions. The My Map / Friends scope switcher is established; friend/group organization within Friends remains open, and accounts/shared access need a backend.

Typography is Allo Medium in controls and supported Latin geographic labels. Non-Latin glyphs retain Noto fallback.

## Building exploration (latest, 2026-11-28)

On My Map, tapping a registered building footprint, a quiet place label or a photo/video memory opens the place's real 3D sculpture above its memories. Drag to orbit; pinch/scroll to zoom. Arrow keys orbit, +/- zoom and Home/reset restores the initial angle. Turn it around explicitly enables rotation; reduced motion disables that movement. A named building chooser and previous/next controls browse all fifteen places. Entry rows open the existing memory detail and explicit playback. Back or Escape returns through entry → building → original map camera. Personal building labels are hidden in Friends and during creation; no automatic model spin or fake loading/generation claim is added.

## Latest direction — models replace real map buildings (2026-11-28)

The user rejected the separate sculpture stage, building chooser, previous/next controls, studio plinths and imposed yellow/orange pastel treatment. Those viewer files and UI are removed. `src/building-layer.js` draws GLB geometry inside the existing MapLibre canvas, projection and depth buffer; no second canvas or orbit-gallery UI is mounted. A memory at a verified modeled place eases the native map camera toward that building and hides memory cards while focused. Back/Escape restores the previous map. Places without a verified model keep their normal memory viewer. Preserve the concurrent timeline/travel work.

Exact dimensions come from the SAME OpenFreeMap vector-tile source as the map: `assets/models/footprints.geojson`, including all matched source building parts and their individual render_height/render_min_height. `src/building-footprint-model.js` generates geometry in metres, retaining polygon components, holes, source orientation and heights. There is no display-size multiplier. Photo-informed facade relief extends only centimetres from the source mass. Tile features sometimes group many unrelated buildings: `src/building-context.js` removes only the replaced polygon components and preserves the remaining components in a matching gray context layer; never filter away a whole grouped feature without restoring its unrelated components.

`assets/models/references.json` records research for all 15 places. Thirteen have verified source geometry. Biidaasige's individual play structures and Palm Green lack a matched source building polygon; no exact-size model is claimed or mounted there. Photos guide color, signage, glazing and characteristic forms, not invented geographic measurements. Source heights themselves can be approximate or disagree with real-world reference heights; matching map data is not a claim of surveying accuracy. No photographs with faces were uploaded for generation or newly committed.

Lighting follows the map's light direction, with subdued exterior materials, varied emissive window panes, opaque mullions, low-level facade occlusion and stronger interior emission on the dark map. Windows are illustrative, not live occupancy data. Apple Maps research used the public Canadian Detailed City Experience examples: https://www.apple.com/ca/newsroom/2022/03/apple-maps-delivers-new-beautifully-detailed-experiences-to-explore-canadian-cities/ . No proprietary Apple production pipeline or models are claimed.

Rebuild with `npm run models`; refresh source geometry explicitly with `node scripts/cache-building-footprints.mjs`. Runtime loads the checked-in models and makes no model-generation, geocoding or measurement requests. The normal map still loads map tiles.

## Demo entrance — 2026-11-28

Every page load opens onboarding. Its intro frames the same application globe with the real night geography, sky/atmosphere, shared photo tiles and circular Friends markers. The globe slowly turns, a fictional friend travels and photos pop in. Only the white heading, Google/email buttons and top-right Skip accompany it; there is no wordmark, location caption, description or demo footer. The presentation markers are noninteractive and provider credits remain accessible.

Google enters the local demo directly. Email uses a Sign in screen with one email field and Continue, then Enter code with six numeric boxes, forward focus, paste, backspace and arrows. The visible demo code is 123456; wrong codes show Incorrect code. A matching sixth digit briefly lights the borders green and automatically enters the map, without Verify/Open my map actions or a success screen. Back uses the same 52px glass material and filled arrow as the app controls. Primary buttons are 64px high and the secondary sign-in button uses shared glass styling. Back returns one step; Skip stays available throughout. Completion removes presentation markers, restores the full map and original camera and reveals its normal controls. Reload resets the entrance. No authentication request or email is sent. Keyboard focus cannot reach the covered map controls; reduced motion keeps the scene still.

## Latest Friends and month navigation — 2026-11-28

Friends uses the same exact-day ruler. Entering frames everyone once with padding. Scrubbing changes each person's fictional location and sample memories, with no camera following and no route/tail display. Panning/zooming stays entirely under user control. Only people physically within 15m share a compact avatar cluster; screen overlap is resolved with separate offset avatars and tiny position anchors. Month shortcuts beside the date use grey text at the date's size, with MingCute arrows; previous/next month jumps clamp to available dates, and the forward shortcut becomes All in the latest month.

Place/entry transitions are interruptible: repeated taps, Back/Escape, cold/cached model readiness, scope changes, sheet drags and close/reopen sequences must leave exactly the current view visible and interactive. Model loading never controls whether the sheet rises.
