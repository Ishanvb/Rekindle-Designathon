# Travel playback handoff

Current contract, 2026-11-28: timeline, travel and Friends. Supersedes strict zoom retention, held widest overviews and independently updated trail layers.

## Timeline input and presentation

- The full-width ruler sits immediately above the bottom profile / My Map–Friends / plus row.
- Every calendar day remains selectable; memory filtering matches that exact day.
- **All is a state, not an endpoint** (user direction, 2026-11-28). The ruler rests on the latest day
  with its centre tick deactivated (grey) and a white All label; there is no All tick. Tapping or
  starting to swipe activates the centre tick (it balloons, then settles large and gold, gold label).
  Tapping again returns to All without moving the ruler or the map camera; tapping once more
  reselects the same day. There is no separate reset button.
- Ticks are uniform (memory counts never change their size). Active: heights rise exponentially
  toward the centre (only the ~3–4 nearest marks rise noticeably); only **day ticks** take the gold
  handoff, so subdivisions never pulse gold. Deactivated: the centre is the sole slightly larger tick.
  The activation balloon shares the ruler's single RAF loop.
- Stems are bright white; every decorative mark beyond the latest day is a 3px round dot.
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
  destination directly for long jumps, or within 320ms for nearby jumps; no intermediate countries replay.
  Gaps of at most 48 hours retain routed travel.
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
- Draw the blue dot as a screen-facing overlay quad at the trail head's exact position/altitude.
  Buildings cannot cut into it, and its edges clip individually at the viewport. Globe projection
  still hides the far side; distant tile coordinates are guarded against false polar positions.
- Trails have thicker/brighter heads and thinner transparent tails; older segments fade by age.
  Keep the existing 72-hour horizon. All clears the trail and restores the current demo dot.
- Flight altitude remains visually exaggerated at globe scale, not recorded telemetry.
  Its projected ground shadow is black. Suppress the DOM historical dot only while the GPU point draws.
- No second canvas, external renderer or idle repaint loop. Release GPU resources on removal.

## Camera and Friends

`src/travel-camera.js` uses the user's starting scale as its reference across repeated seeks.
Local scrubs pull close views back only slightly, capped at zoom 12.9 (the default 13.4 becomes 12.9).
Already-wide views stay wide. During routed travel, the camera recomputes A (presented dot) and
B (target position), framing their short great-circle midpoint within the phone's available space.
Framing uses the remaining A/B distance and direction; it tightens as A approaches B.
There is no retained widest view. Damped zoom and 90ms centre following settle within 320ms after release.
Long journeys finish at B with regional context: the preferred scale minus 0.75, capped at zoom 12.65.
Discontinuous long seeks focus B immediately, skipping any globe excursion; nearby discontinuous seeks
focus B within 320ms. Presented-position callbacks own updates; there is no separate onSettle camera move.
While the presented point or destination is airborne, zoom is capped at 4.2 so the camera stays above the raised dot. Ground arrival restores close framing.
Manual map input cancels frames and clears the scale reference; the next seek captures it anew. Reduced motion is immediate.

A Friends avatar stack is one 42px circle, matching the teammate’s latest markers, with pair/triangle/2×2 mini-avatar layouts and an overflow count. Tapping fits **all members**, then fans overlaps into individual avatars.
Fan offsets do not change geographic coordinates. Personal history remains My Map-only.

## Data and verification

GPS, trip timestamps and modes remain fictional; cached OpenStreetMap/Valhalla geometry needs no live routing.
Initial dates match demo visits and say Demo date; original capture/import provenance and gallery behavior stay separate.

Focused tests cover pointer/wheel/keyboard/reduced-motion input; finite seek/retargeting;
frame-by-frame forward/reverse endpoint equality; tile precision and dateline geometry;
A/B camera framing, tightening, bounded settling and interruption; and friend bounds/fans.
The revised camera passes 14 focused tests. Combined browser QA verified local scrubs at zoom 12.9 with a complete, attached blue dot; October 4 flight holds at 4.2 and October 5 landing returns to 12.65. No console or shader errors occurred. Fast reversals reached the correct date, and direct jumps skipped intermediate countries.
Latest globe QA verified September 25 → 24 makes a full 360° rotation (−2.09° to 358.00°),
rapid reversals produced no console/shader errors, and warm city lights appeared on the night side.
Street/globe crossings applied the stored timeline light correctly. The circular Friends stack framed
all five people with no detail sheet opening. No device GPS or frame-rate benchmark is claimed; localhost remains running.
