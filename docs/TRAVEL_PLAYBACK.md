# Travel playback handoff

Current contract, 2026-11-28: timeline, travel and Friends. Supersedes strict zoom retention, held widest overviews and independently updated trail layers.

## Timeline input and presentation

- The full-width ruler sits immediately above the bottom profile / My Map–Friends / plus row.
- Every calendar day remains selectable; memory filtering matches that exact day.
- **All is the right-end dot** (latest user direction, 2026-11-28): a 4px white dot and white label.
  A tap on a date jumps to All; a tap at All jumps back to the date you were just on (latest day
  if none). Corner hints show where a tap goes: "All →" top-right on a date, "← date" top-left at
  All; both are tappable. Returning to All never moves the map camera. No separate reset button.
- **Friends tab:** the timeline stays visible as a static display parked on the All dot (label "All",
  no hints, no input, nothing published to playback). Returning to My Map restores the exact date
  and ruler position from before (`timeline.setStatic`).
- Ticks are uniform (memory counts never change their size). Heights rise exponentially
  toward the centre (only the ~3–4 nearest marks rise noticeably); **any mark** under the centre,
  day or subdivision, swells to the large gold centre while dragging; releasing on a subdivision
  snaps to the nearest day tick (user direction, 2026-11-28). At All the swell fades and All stays a dot.
- Stems are bright white; every decorative mark beyond the All dot is a 3px round dot.
  The tape follows the finger: drag right for earlier dates and left for later dates;
  keyboard arrows keep their chronological direction.
- Pointer and wheel targets feed a finite 50ms-response RAF chase. Release snaps for
  160ms without added inertia; the date label keeps its small fade/vertical transition.
- `onScrub` emits `{ date, phase, scrubVelocity, interacting }`. Velocity is finite,
  signed **presented-phase days/second**, not raw pointer speed. Release emits
  `interacting: false` immediately, even if position has not changed; settling ends at zero velocity.
- Date picker, Home/End (first/latest day), page jumps and returning to All publish only the
  destination, avoiding intermediate-month callbacks. While in All, `onScrub` publishes
  `{ date: null, phase: 0, scrubVelocity: 0 }`; app.js then stops camera following. Single-day arrows/drag/wheel stay continuous; reduced motion is direct.

## One presented travel clock

`src/location-history.js` maps the `src/travel-playback.js` distance cursor through
`src/location-history-model.js`. Dot, route head and camera use one presented timestamp/point; sunlight follows the rendered ruler directly.

- Follow cached road/path geometry for ground travel and great-circle geometry for flights.
  Compress stationary dwell during seeks; finish at the exact requested time and place.
- A presented-to-target gap **over 48 hours** publishes the exact destination dot/trail immediately,
  with one-shot `cameraFrom` metadata holding the previous presented point. The camera focuses the
  destination city within 320ms; no intermediate countries replay.
  Gaps of at most 48 hours retain routed travel.
- Active input immediately pursues the latest target with a critically damped response;
  there is no intent window, queue or overshoot. A closer target brakes the incoming velocity
  before pursuit, avoiding a one-frame clamp. Active dropped frames advance at most 50ms;
  released motion still consumes real elapsed time. This supersedes the former 120ms coalescing.
- Release finishes within a 300ms local / 500ms world settle, even when its target is unchanged.
  Subsequent ruler-snap targets share that remaining budget instead of restarting catch-up.
  Non-interacting jumps within 48 hours take 240–700ms; there is no independent animation queue.
- Reduced motion and explicit immediate updates bypass travel. Hidden scopes settle their
  pending state without rendering personal history. Destroy cancels frames and removes layers.
- Sunlight follows the ruler’s UTC time and season: one full turn per adjacent day,
  without secondary smoothing or catch-up. Direct adjacent-day calls finish in 160ms;
  >48h jumps/All use a 220ms nearest-orientation blend. All restores actual current sunlight.
- A static GPU globe mesh shades a continuous twilight gradient into a darker night side.
  Warm city glows fade with sunset. Shading and lights only appear while the projected Earth
  outline is visible; they fade out before regional views. Light size follows the apparent globe
  radius, with softer brightness at the widest view and more light as the globe fills the phone. Only sun uniforms change;
  no moving GeoJSON bands, source uploads or idle animation loop. City positions come from
  [Natural Earth v5.1.2](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2),
  public-domain data: 3,116 cities of 100,000+ people plus capitals. These are stylized lights,
  not satellite imagery. `src/night-cities.js` records source provenance.

## Trail rendering

`src/flight-trail.js` and `src/trail-geometry.js` render ground/flight ribbons, the historical point and a black flight shadow in MapLibre's
WebGL context. This is one coordinated renderer across scales, without a duplicate blue ground stroke.

- Build ribbon and point geometry from the same snapshot so the head meets the dot.
- Use tile-local coordinates and the SDK's matching projection data at high zoom to retain precision.
- Draw the blue dot as a screen-facing overlay quad at the trail head's exact position/altitude.
  Buildings cannot cut into it, and its edges clip individually at the viewport. Globe projection
  still hides the far side; distant tile coordinates are guarded against false polar positions.
- Render a short tail behind the presented dot, roughly 70 screen pixels, with a thicker/brighter
  head and thin transparent end. Ground tails cap at 1.5 km walking / 3.5 km driving; flight tails
  cap at 1,600 km. This supersedes the old 72-hour route network. Sample at most 73 route points
  before date-line splitting. Preserve one taper across split pieces.
- Reverse scrubs grow a new tail from the distance actually travelled, rather than flipping a
  full-length line across the head. Manual zoom resizes the tail without restarting playback.
  After arrival, the tail retracts toward the parked dot and fades over 550ms, then stops
  requesting frames. It does not move or fade the dot. New movement interrupts the drain.
  Direct/immediate date jumps create no frozen tail. All restores the current demo dot.
- Flight altitude remains visually exaggerated at globe scale, not recorded telemetry.
  Its projected ground shadow is black. Suppress the DOM historical dot only while the GPU point draws.
- Blue ribbons use horizon-clipped projection above map geometry, so roads/buildings cannot
  slice through them. The black flight shadow remains on the ground.
- No separate trail canvas, external renderer or idle repaint loop. Release GPU resources on removal.

## Camera and Friends

`src/travel-camera.js` anchors local travel to a city from the shared registry. Barcelona stays
centred at zoom 12, Toronto 11.85, Waterloo 12.3 and Delhi 10.85. A manually wider view stays
wide. The blue dot can move through streets within this steady overview; each local sample no
longer re-centres the camera. City selection uses 25 km entry / 35 km exit hysteresis.

Between cities, frame the presented point and destination together along their short great-circle
arc, tightening as the remaining distance shrinks. During flights, zoom is capped at 4.2 to keep
the camera above the raised point. Arrival restores the destination city overview. A new target
replaces the previous target; stable framing finishes within 320ms, release within 360ms.
Discontinuous date jumps ease directly to the destination city rather than replaying skipped trips.
Manual map input interrupts following and resets its preferred scale; reduced motion is immediate.

`src/globe-view.js` shares curvature, apparent radius and zoom limits across the map, lighting,
camera and sky. Earth cannot shrink below 76% of the shorter viewport dimension, accounting for
latitude and perspective. Stars occupy a fixed celestial sphere and project through the orbital
camera, including continuous date-line pans. Fast motion introduces at most 1.25px of blur,
strongest toward the screen edges; its finite settle stops repainting. Reduced motion skips blur.

Memory cards keep exact selected-day filtering. `setPlaybackTime` reveals them when the presented
journey crosses a demo visit time in either direction, or reaches within 90m on the ground. Each
reveal stays visible for that selected day; settling reveals the rest of that day's cards. All
shows every memory. Unchanged playback frames do not rebuild clusters or restart their spring.

A Friends avatar stack is one 42px circle, matching the teammate’s latest markers, with pair/triangle/2×2 mini-avatar layouts and an overflow count. Tapping fits **all members**, then fans overlaps into individual avatars.
Fan offsets do not change geographic coordinates. Personal history remains My Map-only.

## Data and verification

GPS, trip timestamps and modes remain fictional; cached OpenStreetMap/Valhalla geometry needs no live routing.
Initial dates match demo visits and say Demo date; original capture/import provenance and gallery behavior stay separate.

Focused tests cover pointer/wheel/keyboard/reduced-motion input; finite seek/retargeting;
frame-by-frame forward/reverse endpoint equality; tile precision and dateline geometry;
A/B camera framing, tightening, bounded settling and interruption; and friend bounds/fans.
Latest focused checks cover steady city anchors and boundary hysteresis, finite camera settling,
forward/reverse tail attachment, mode transitions, date-line taper continuity, globe size/curvature
limits, celestial projection, and visit-triggered memory reveals. Browser checks cover the combined
street/globe journey, zoom limits, visible cards and shader errors. No device GPS or frame-rate
benchmark is claimed; localhost remains running.
