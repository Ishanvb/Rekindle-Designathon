# Travel playback handoff

Current contract, 2026-11-28: timeline, travel and Friends. Supersedes strict zoom retention and independently updated trail layers.

## Timeline input and presentation

- The full-width ruler sits immediately above the bottom profile / My Map–Friends / plus row.
- Every calendar day remains selectable; memory filtering matches that exact day.
- Actual **day ticks** share a broad grey-to-gold height/width handoff around the centre.
  Minor subdivisions stay quiet, avoiding three highlight pulses per day. No fixed overlay.
- All is the rightmost/default endpoint: a 4px white dot and white label. Dates use gold.
  Tap the ruler without dragging to return to All; there is no separate reset button.
- Pointer and wheel targets feed a finite 50ms-response RAF chase. Release snaps for
  160ms without added inertia; the date label keeps its small fade/vertical transition.
- `onScrub` emits `{ date, phase, scrubVelocity, interacting }`. Velocity is finite,
  signed **presented-phase days/second**, not raw pointer speed. Release emits
  `interacting: false` immediately, even if position has not changed; settling ends at zero velocity.
- Date picker, Home/End, page jumps and All reset publish only the destination, avoiding
  intermediate-month callbacks. Single-day arrows/drag/wheel stay continuous; reduced motion is direct.

## One presented travel clock

`src/location-history.js` maps the `src/travel-playback.js` distance cursor through
`src/location-history-model.js`. Dot, route head and camera use one presented timestamp/point; sunlight follows the rendered ruler directly.

- Follow cached road/path geometry for ground travel and great-circle geometry for flights.
  Compress stationary dwell during seeks; finish at the exact requested time and place.
- A presented-to-target gap **over 48 hours** publishes the exact destination dot/trail immediately,
  with one-shot `cameraFrom` metadata holding the previous presented point. Only the camera eases
  between endpoint framing; no intermediate countries replay. Gaps of at most 48 hours retain routed travel.
- Active input immediately pursues the latest target with a critically damped response;
  there is no intent window, queue or overshoot. This supersedes the former 120ms coalescing.
- Release finishes within a 300ms local / 500ms world settle, even when its target is unchanged.
  Subsequent ruler-snap targets share that remaining budget instead of restarting catch-up.
  Non-interacting jumps within 48 hours take 240–700ms; there is no independent animation queue.
- Reduced motion and explicit immediate updates bypass travel. Hidden scopes settle their
  pending state without rendering personal history. Destroy cancels frames and removes layers.
- Sunlight follows the ruler’s UTC time and season: one full turn per adjacent day,
  without secondary smoothing or catch-up. Direct adjacent-day calls finish in 160ms;
  >48h jumps/All use a 220ms nearest-orientation blend. All restores actual current sunlight.
- A static GPU globe mesh shades a continuous twilight gradient into a darker night side.
  Warm city glows fade with sunset and disappear by street zoom. Only sun uniforms change;
  no moving GeoJSON bands, source uploads or idle animation loop. City positions come from
  [Natural Earth v5.1.2](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2),
  public-domain data: 3,116 cities of 100,000+ people plus capitals. These are stylized lights,
  not satellite imagery. `src/night-cities.js` records source provenance.

## Trail rendering

`src/flight-trail.js` and `src/trail-geometry.js` render ground/flight ribbons, the historical point and a black flight shadow in MapLibre's
WebGL context. This is one coordinated renderer across scales, without a duplicate blue ground stroke.

- Build ribbon and point geometry from the same snapshot so the head meets the dot.
- Use tile-local coordinates and the SDK's matching projection data at high zoom to retain precision.
- Trails have thicker/brighter heads and thinner transparent tails; older segments fade by age.
  Keep the existing 72-hour horizon. All clears the trail and restores the current demo dot.
- Flight altitude remains visually exaggerated at globe scale, not recorded telemetry.
  Its projected ground shadow is black. Suppress the DOM historical dot only while the GPU point draws.
- No second canvas, external renderer or idle repaint loop. Release GPU resources on removal.

## Camera and Friends

Starting a scrub/seek pulls a close city view back to at most zoom 11.8; already-wide views stay wide.
`src/travel-camera.js` frames A (presented dot) and B (target position) around their short great-circle
midpoint. Geographic A/B distance sets the overview, not accumulated route-clock distance.
Hold the widest normalized scale through the gesture to avoid breathing. Damped zoom and 90ms
centre following settle within 320ms after stopping, normally centred on the final dot; keep that overview.
For >48-hour jumps, ease only the old/new endpoint frame within 320ms and retain its geographic midpoint.
Presented-position callbacks own camera updates; the redundant app-level onSettle follow is removed.
There is no arrival hold or zoom-back. Manual input cancels capture/frames; reduced motion is immediate.

A Friends avatar stack is one 42px circle, matching the teammate’s latest markers, with pair/triangle/2×2 mini-avatar layouts and an overflow count. Tapping fits **all members**, then fans overlaps into individual avatars.
Fan offsets do not change geographic coordinates. Personal history remains My Map-only.

## Data and verification

GPS, trip timestamps and modes remain fictional; cached OpenStreetMap/Valhalla geometry needs no live routing.
Initial dates match demo visits and say Demo date; original capture/import provenance and gallery behavior stay separate.

Focused tests cover pointer/wheel/keyboard/reduced-motion input; finite seek/retargeting;
frame-by-frame forward/reverse endpoint equality; tile precision and dateline geometry;
A/B camera framing, stable overview, bounded settling and interruption; and friend bounds/fans.
Latest browser checks: fast native reversals reach the correct date with an attached trail head;
city zoom 13.4 pulls back to 11.616 and stays; October 4 airborne playback settles at globe scale and stays.
All → August 14 publishes the target immediately and holds the Atlantic A/B midpoint, without an Arctic/India detour.
No errors were observed. Prior Friends QA still frames all five people as one group without opening an individual sheet.
Street/globe crossings apply the stored timeline light correctly. No device GPS or frame-rate benchmark is claimed; localhost remains running.

Latest globe QA verified September 25 → 24 makes a full 360° rotation (−2.09° to 358.00°),
rapid reversals produce no console/shader errors, and warm city lights appear on the night side.
The newly merged circular Friends stack still frames all five people with no detail sheet opening.
