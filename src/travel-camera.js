import { interpolateGreatCircle } from './location-history-model.js';
import { distanceMeters } from './location-model.js';
import { CITIES } from './places.js';
import { minimumGlobeZoomForMap } from './globe-view.js';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const latitudeScale = latitude => Math.log2(Math.max(.015, Math.cos(clamp(latitude, -89, 89) * Math.PI / 180)));
const normalizedZoom = (zoom, latitude) => zoom - latitudeScale(latitude);
const valid = point => point && Number.isFinite(point.longitude) && Number.isFinite(point.latitude);
const asLocation = center => ({ longitude: center.lng, latitude: center.lat });
const airborne = point => point?.mode === 'flight' && point.altitude > 0;
const TAG = { autoTilt: true, timelineFollow: true };
const CITY_ZOOM = { toronto: 11.85, waterloo: 12.3, barcelona: 12.0, delhi: 10.85 };

/** Hysteresis keeps the same city while nearby streets pass beneath the dot. */
export function travelCity(point, previous = null) {
  if (!valid(point) || airborne(point)) return null;
  if (previous && distanceMeters(point, previous) < 35_000) return previous;
  const nearest = CITIES.reduce((best, city) => distanceMeters(point, city) < distanceMeters(point, best) ? city : best);
  return distanceMeters(point, nearest) <= 25_000 ? nearest : null;
}

/** Fit the actual A/B arc against the available horizontal and vertical space. */
export function travelFrame(from, to, { width = 390, height = 844, fov = 36.87 } = {}) {
  const center = interpolateGreatCircle(from, to, .5) || from;
  const distance = distanceMeters(from, to);
  const angle = Math.min(Math.PI / 2, distance / (2 * 6_371_000));
  const radians = Math.PI / 180, delta = (to.longitude - center.longitude) * radians;
  const lat = center.latitude * radians, endLat = to.latitude * radians;
  const east = Math.cos(endLat) * Math.sin(delta);
  const north = Math.cos(lat) * Math.sin(endLat) - Math.sin(lat) * Math.cos(endLat) * Math.cos(delta);
  const length = Math.hypot(east, north) || 1;
  const radius = Math.max(48, Math.min(
    Math.max(48, (width - 56) / 2) / Math.max(.001, Math.abs(east) / length),
    Math.max(48, (height - 440) / 2) / Math.max(.001, Math.abs(north) / length),
  )) * .97;
  const cameraDistance = height / (2 * Math.tan(fov * Math.PI / 360));
  const denominator = cameraDistance * Math.sin(angle) - radius * (1 - Math.cos(angle));
  const sphereRadius = denominator > 1e-8 ? radius * cameraDistance / denominator : Infinity;
  return { center, distance, scale: Math.log2(2 * Math.PI * sphereRadius / 512) };
}

/** Adapt to the remaining A/B distance, retaining the user’s preferred scale between seeks. */
export function createTravelCamera(map, {
  requestFrame = callback => requestAnimationFrame(callback),
  cancelFrame = id => cancelAnimationFrame(id),
  reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
} = {}) {
  let point = null, state = {}, session = null, preferred = null, target = null, city = null, frame = 0, previousAt = null, disposed = false;
  const container = map.getContainer?.();
  const currentScale = () => normalizedZoom(map.getZoom(), map.getCenter().lat);
  const record = mode => { if (container?.dataset) container.dataset.travelCameraMode = mode; };
  function stopFrame() { if (frame) cancelFrame(frame); frame = 0; previousAt = null; }
  function paint(center, scale, pitch, bearing) {
    const minimum = minimumGlobeZoomForMap(map, center.latitude);
    map.jumpTo({ center: [center.longitude, center.latitude],
      zoom: clamp(scale + latitudeScale(center.latitude), minimum, map.getMaxZoom?.() ?? 20),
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
    const finiteJump = session.direct;
    if (!state.interacting || finiteJump) session.releaseTime += dt;
    session.targetTime += dt;
    if (session.targetTime >= .32 || ((!state.interacting || finiteJump) && session.releaseTime >= .36)) {
      exact(); previousAt = null; return;
    }
    const alpha = 1 - Math.exp(-dt / .09);
    const center = interpolateGreatCircle(asLocation(map.getCenter()), target.center, alpha) || target.center;
    // Reset opposing velocity when intent reverses, so tightening never carries
    // the camera farther out before responding to the new endpoint.
    if (session.velocity * (target.scale - session.scale) < 0) session.velocity = 0;
    const oldScale = session.scale, error = oldScale - target.scale, omega = 32;
    const movement = (session.velocity + omega * error) * dt;
    const decay = Math.exp(-omega * dt);
    session.scale = clamp(target.scale + (error + movement) * decay, Math.min(oldScale, target.scale), Math.max(oldScale, target.scale));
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
    point = { ...position };
    state = playback;
    const destination = valid(state.targetPosition) ? state.targetPosition : point;
    const needsContext = cameraFrom || airborne(point) || airborne(destination) || state.interacting || state.settled === false || distanceMeters(point, destination) > 1;
    if (!session && !needsContext) {
      map.jumpTo({ center: [point.longitude, point.latitude] }, TAG); record('local'); return;
    }
    if (!preferred) {
      const zoom = map.getZoom(), latitude = map.getCenter().lat;
      preferred = { scale: currentScale(), latitude,
        local: normalizedZoom(zoom > 12.9 ? Math.min(12.9, zoom - .35) : zoom, latitude),
        regional: normalizedZoom(zoom > 11.8 ? Math.min(12.65, zoom - .75) : zoom, latitude) };
    }
    if (!session || cameraFrom || newRequest || (state.interacting && !wasInteracting)) {
      session = { scale: currentScale(), velocity: 0, releaseTime: 0, targetTime: 0, long: false, direct: false };
    }
    const fit = travelFrame(cameraFrom || point, destination, { width: container?.clientWidth || 390,
      height: container?.clientHeight || 844, fov: map.getVerticalFieldOfView?.() || 36.87 });
    session.long ||= fit.distance >= 250_000;
    session.direct ||= Boolean(cameraFrom);
    // Discontinuous seeks skip irrelevant travel entirely. Continuous seeks fit
    // only the distance still to travel, never a retained globe-scale minimum.
    const arrived = state.settled === true || session.direct;
    const inFlight = airborne(point) || airborne(destination);
    const sourceCity = travelCity(point, city), destinationCity = travelCity(destination, city);
    const anchor = !inFlight && destinationCity && (arrived || sourceCity?.id === destinationCity.id) ? destinationCity : null;
    if (anchor) city = anchor;
    const center = anchor || (arrived ? destination : fit.center);
    const cap = anchor ? Math.min(preferred.scale, normalizedZoom(CITY_ZOOM[anchor.id], anchor.latitude))
      : arrived && session.long ? preferred.regional : preferred.local;
    const next = { center, scale: Math.max(normalizedZoom(minimumGlobeZoomForMap(map, center.latitude), center.latitude),
      Math.min(anchor || arrived ? cap : Math.min(cap, fit.scale),
        inFlight ? normalizedZoom(4.2, center.latitude) : Infinity)) };
    const changed = !target || distanceMeters(target.center, next.center) > .3 || Math.abs(target.scale - next.scale) > .001;
    target = next;
    if (changed) session.targetTime = 0;
    if (state.interacting && !session.direct) session.releaseTime = 0;
    if (state.reducedMotion || reducedMotion()) { stopFrame(); exact(); return; }
    if (!changed && !frame) return;
    record('overview');
    if (!frame) frame = requestFrame(tick);
  }
  function interrupt() { stopFrame(); point = null; state = {}; session = null; preferred = null; target = null; city = null; record('local'); }
  return { follow, interrupt, destroy() { interrupt(); disposed = true; } };
}
