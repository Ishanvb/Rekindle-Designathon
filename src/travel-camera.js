import { interpolateGreatCircle } from './location-history-model.js';
import { distanceMeters } from './location-model.js';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const latitudeScale = latitude => Math.log2(Math.max(.015, Math.cos(clamp(latitude, -89, 89) * Math.PI / 180)));
const normalizedZoom = (zoom, latitude) => zoom - latitudeScale(latitude);
const valid = point => point && Number.isFinite(point.longitude) && Number.isFinite(point.latitude);
const asLocation = center => ({ longitude: center.lng, latitude: center.lat });
const TAG = { autoTilt: true, timelineFollow: true };

/** A conservative projected arc fit: the complete short arc sits within this radius. */
export function travelFrame(from, to, { width = 390, height = 844, fov = 36.87 } = {}) {
  const center = interpolateGreatCircle(from, to, .5) || from;
  const distance = distanceMeters(from, to);
  const angle = Math.min(Math.PI / 2, distance / (2 * 6_371_000));
  const radius = Math.max(48, Math.min((width - 88) / 2, (height - 390) / 2));
  const cameraDistance = height / (2 * Math.tan(fov * Math.PI / 360));
  const denominator = cameraDistance * Math.sin(angle) - radius * (1 - Math.cos(angle));
  const sphereRadius = denominator > 1e-8 ? radius * cameraDistance / denominator : Infinity;
  return { center, distance, scale: Math.log2(2 * Math.PI * sphereRadius / 512) };
}

/** Quickly frame the presented point and current intent. Keep the overview on release. */
export function createTravelCamera(map, {
  requestFrame = callback => requestAnimationFrame(callback),
  cancelFrame = id => cancelAnimationFrame(id),
  reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
} = {}) {
  let point = null, state = {}, session = null, target = null, frame = 0, previousAt = null, disposed = false;
  const container = map.getContainer?.();
  const currentScale = () => normalizedZoom(map.getZoom(), map.getCenter().lat);
  const record = mode => { if (container?.dataset) container.dataset.travelCameraMode = mode; };
  function stopFrame() { if (frame) cancelFrame(frame); frame = 0; previousAt = null; }
  function paint(center, scale, pitch, bearing) {
    map.jumpTo({ center: [center.longitude, center.latitude],
      zoom: clamp(scale + latitudeScale(center.latitude), map.getMinZoom?.() ?? -.85, map.getMaxZoom?.() ?? 20),
      pitch, bearing }, TAG);
  }
  function exact() {
    paint(target.center, target.scale, 0, 0);
    session.scale = target.scale;
    record(state.interacting ? 'overview' : 'settled');
  }
  function tick(now) {
    frame = 0;
    if (disposed || !session || !target) return;
    const dt = previousAt === null ? 1 / 60 : clamp((now - previousAt) / 1000, 1 / 240, 1 / 30);
    previousAt = now;
    const finiteJump = Boolean(session.jumpCenter);
    if (!state.interacting || finiteJump) session.releaseTime += dt;
    if ((!state.interacting || finiteJump) && session.releaseTime >= .32) { session.released = true; exact(); previousAt = null; return; }
    const alpha = 1 - Math.exp(-dt / .09);
    const center = interpolateGreatCircle(asLocation(map.getCenter()), target.center, alpha) || target.center;
    // Critically damped zoom has no held pose or overshoot. The target can only
    // widen during this gesture, so route progress cannot make the view breathe.
    const error = session.scale - target.scale, omega = 28;
    const movement = (session.velocity + omega * error) * dt;
    const decay = Math.exp(-omega * dt);
    session.scale = target.scale + (error + movement) * decay;
    session.velocity = (session.velocity - omega * movement) * decay;
    paint(center, session.scale, map.getPitch() * (1 - alpha), map.getBearing() * (1 - alpha));
    const settled = distanceMeters(center, target.center) < .3 && Math.abs(session.scale - target.scale) < .001
      && Math.abs(map.getPitch()) < .01 && Math.abs(map.getBearing()) < .01;
    if (settled && state.interacting) { exact(); previousAt = null; return; }
    frame = requestFrame(tick);
  }
  function follow(position, playback = {}) {
    if (disposed || !valid(position)) return;
    const wasInteracting = Boolean(state.interacting);
    const newRequest = state.settled === true && playback.settled === false;
    const cameraFrom = valid(playback.cameraFrom) ? playback.cameraFrom : null;
    point = { longitude: position.longitude, latitude: position.latitude };
    state = playback;
    const destination = valid(state.targetPosition) ? state.targetPosition : point;
    const needsContext = cameraFrom || state.interacting || state.settled === false || distanceMeters(point, destination) > 1;
    if (!session && !needsContext) {
      map.jumpTo({ center: [point.longitude, point.latitude] }, TAG); record('local'); return;
    }
    if (!session || cameraFrom || newRequest || (state.interacting && !wasInteracting)) {
      const zoom = map.getZoom(), latitude = map.getCenter().lat;
      const scale = currentScale();
      session = { scale, velocity: 0, floor: scale,
        cap: normalizedZoom(zoom > 11.8 ? Math.min(11.8, zoom - 1) : zoom, latitude),
        releaseTime: 0, released: false };
    }
    if (session.jumpDestination && distanceMeters(destination, session.jumpDestination) > 1) {
      session.jumpCenter = null; session.jumpDestination = null;
    }
    const fit = travelFrame(cameraFrom || point, destination, { width: container?.clientWidth || 390,
      height: container?.clientHeight || 844, fov: map.getVerticalFieldOfView?.() || 36.87 });
    if (cameraFrom) { session.jumpCenter = fit.center; session.jumpDestination = { ...destination }; }
    session.floor = Math.min(session.floor, session.cap, fit.scale);
    target = { center: session.jumpCenter || (state.settled ? point : fit.center), scale: session.floor };
    if (state.interacting && !session.jumpCenter) { session.releaseTime = 0; session.released = false; }
    if (state.reducedMotion || reducedMotion() || session.released) {
      stopFrame(); exact(); return;
    }
    record('overview');
    if (!frame) frame = requestFrame(tick);
  }
  function interrupt() { stopFrame(); point = null; state = {}; session = null; target = null; record('local'); }
  return { follow, interrupt, destroy() { interrupt(); disposed = true; } };
}
