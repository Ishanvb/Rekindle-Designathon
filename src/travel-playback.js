// Scalar route-distance pursuit. Coordinates always come from the cached path;
// one caller-owned RAF drives the latest intent without queueing old waypoints.
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const finite = value => typeof value === 'number' && Number.isFinite(value);
const LONG_TRAVEL_METRES = 250_000;
const PURSUIT_FREQUENCY = 40;

/** Initial jumps are brief; drag tracking uses a roughly 100ms response. */
export function travelDuration(distance, { interacting = false, releasing = false } = {}) {
  const metres = finite(distance) ? Math.abs(distance) : 0;
  if (interacting) return .1;
  if (releasing) return metres >= LONG_TRAVEL_METRES ? .5 : .3;
  return clamp(.24 + Math.log10(1 + metres / 1000) * .105, .24, .7);
}

/**
 * setTarget(cursor, { scrubVelocity: signedDaysPerSecond, interacting, immediate })
 * update(elapsedSeconds) -> snapshot. Stop requesting frames once settled.
 * Active input pursues its newest target immediately. On release, one bounded
 * monotone settle finishes; subsequent snap events share its remaining budget.
 */
export function createTravelPlayback({ initialCursor = 0, epsilon = .15 } = {}) {
  let cursor = finite(initialCursor) ? initialCursor : 0;
  let target = cursor, velocity = 0, segment = null, active = false, interacting = false;
  let chaseAge = 0, settleBudget = 0, journeyDistance = 0;
  const tolerance = finite(epsilon) ? Math.max(0, epsilon) : .15;

  function snapshot() {
    const remainingDistance = Math.abs(target - cursor);
    const distance = active ? Math.max(journeyDistance, remainingDistance) : 0;
    return { cursor, target, activeTarget: target, velocity, interacting,
      settled: !active, coalescing: false, remainingDistance, journeyDistance: distance,
      longTravel: distance >= LONG_TRAVEL_METRES };
  }
  function finish() { cursor = target; velocity = 0; segment = null; active = false; settleBudget = 0; }
  function settle(duration) {
    const delta = target - cursor;
    if (Math.abs(delta) <= tolerance) { finish(); return; }
    // Preserve same-direction speed where possible; bounded Hermite slopes
    // cannot run past a closer target or keep drifting after a reversal.
    const slope = clamp(velocity * duration / delta, 0, 3);
    segment = { from: cursor, delta, duration, slope, elapsed: 0 };
    velocity = slope * delta / duration;
    active = true;
  }
  function setTarget(nextCursor, { interacting: nextInteracting = false, immediate = false } = {}) {
    if (!finite(nextCursor)) return snapshot();
    const wasInteracting = interacting, changed = target !== nextCursor;
    interacting = Boolean(nextInteracting);
    target = nextCursor;
    if (immediate) { journeyDistance = 0; finish(); return snapshot(); }
    if (!changed && wasInteracting === interacting) return snapshot();
    const delta = target - cursor;
    if (Math.abs(delta) <= tolerance) { finish(); return snapshot(); }
    journeyDistance = active ? Math.max(journeyDistance, Math.abs(delta)) : Math.abs(delta);
    if (velocity * delta < 0) velocity = 0;
    if (interacting) {
      // A nearer intent must brake into its endpoint instead of having the
      // position clamp turn a fast incoming velocity into a one-frame stop.
      velocity = Math.sign(delta) * Math.min(Math.abs(velocity), PURSUIT_FREQUENCY * Math.abs(delta));
      active = true; segment = null; chaseAge = 0; settleBudget = 0;
    } else {
      if (wasInteracting) settleBudget = travelDuration(delta, { releasing: true });
      else if (!active) settleBudget = travelDuration(delta);
      // Do not restart a long catch-up curve for every timeline snap frame.
      settle(Math.max(.04, settleBudget));
    }
    return snapshot();
  }
  function update(elapsedSeconds) {
    if (!active || !finite(elapsedSeconds) || elapsedSeconds <= 0) return snapshot();
    const elapsed = Math.min(.1, elapsedSeconds);
    const dt = interacting ? Math.min(.05, elapsed) : elapsed;
    if (interacting) {
      chaseAge += elapsed;
      const delta = target - cursor, error = -delta, omega = PURSUIT_FREQUENCY;
      const decay = Math.exp(-omega * dt), coefficient = velocity + omega * error;
      const nextError = (error + coefficient * dt) * decay;
      const next = target + nextError;
      // Keep every frame between the presented point and the latest target.
      cursor = clamp(next, Math.min(cursor, target), Math.max(cursor, target));
      velocity = (velocity - omega * coefficient * dt) * decay;
      if (velocity * (target - cursor) < 0) velocity = 0;
      if (Math.abs(target - cursor) <= tolerance || chaseAge >= (journeyDistance >= LONG_TRAVEL_METRES ? .55 : .35)) finish();
    } else if (segment) {
      settleBudget = Math.max(0, settleBudget - dt);
      segment.elapsed = Math.min(segment.duration, segment.elapsed + dt);
      const t = segment.elapsed / segment.duration, t2 = t * t, t3 = t2 * t;
      const progress = (segment.slope - 2) * t3 + (3 - 2 * segment.slope) * t2 + segment.slope * t;
      const derivative = 3 * (segment.slope - 2) * t2 + 2 * (3 - 2 * segment.slope) * t + segment.slope;
      cursor = segment.from + segment.delta * clamp(progress, 0, 1);
      velocity = segment.delta * Math.max(0, derivative) / segment.duration;
      if (t >= 1) finish();
    }
    return snapshot();
  }
  return { setTarget, update, getState: snapshot };
}
