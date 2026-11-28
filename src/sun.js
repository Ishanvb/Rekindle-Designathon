import { createGlobeNight } from './globe-night.js';
import { globeViewForMap } from './globe-view.js';
// Real-time sunlight on the globe: the atmosphere glows on the side the sun is
// actually on, and the night hemisphere is shaded. Pure helpers are exported for tests.

const RAD = Math.PI / 180;
const wrapLng = lng => ((lng + 180) % 360 + 360) % 360 - 180;

/** Point on Earth where the sun is directly overhead at `date` (±0.1° is plenty here). */
export function subsolarPoint(date = new Date()) {
  const d = date.getTime() / 86400000 + 2440587.5 - 2451545.0; // days since J2000
  const g = (357.529 + 0.98560028 * d) * RAD;                   // mean anomaly
  const q = 280.459 + 0.98564736 * d;                            // mean longitude
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const rightAscension = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / RAD;
  const declination = Math.asin(Math.sin(e) * Math.sin(L)) / RAD;
  const gmstDegrees = (18.697374558 + 24.06570982441908 * d) * 15;
  return { latitude: declination, longitude: wrapLng(rightAscension - gmstDegrees) };
}

/**
 * MapLibre `light.position` ([radial, azimuthal, polar]) for a map-anchored light
 * coming from above `sun`. In MapLibre's map-anchored light frame the surface point
 * (lat, lng) lies along −(cos·sin, sin, cos·cos); verified visually against the
 * night terminator (the glow sits on the sunlit limb).
 */
export function lightPositionFor({ latitude, longitude }, radial = 1.5) {
  const x = -Math.cos(latitude * RAD) * Math.sin(longitude * RAD);
  const y = -Math.sin(latitude * RAD);
  const z = -Math.cos(latitude * RAD) * Math.cos(longitude * RAD);
  // Inverse of MapLibre's sphericalToCartesian (azimuth is offset by 90°).
  return [radial, Math.atan2(-x, y) / RAD, Math.acos(Math.max(-1, Math.min(1, z))) / RAD];
}

/**
 * Street-zoom light for 3D buildings. Fill-extrusions read a map-anchored light
 * *locally*: azimuth clockwise from north, polar angle from straight overhead.
 * Uses the real sun's compass direction at `center`, but keeps the light at most
 * `maxPolar`° from overhead so roofs stay the lightest face (late-autumn and
 * night suns would otherwise light walls more than roofs).
 */
export function localLightPositionFor(sun, { latitude, longitude }, { radial = 1.15, maxPolar = 35 } = {}) {
  const phi = latitude * RAD;
  const dec = sun.latitude * RAD;
  const hour = (longitude - sun.longitude) * RAD; // > 0: observer east of the sun → afternoon
  const east = -Math.cos(dec) * Math.sin(hour);
  const north = Math.cos(phi) * Math.sin(dec) - Math.sin(phi) * Math.cos(dec) * Math.cos(hour);
  const up = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(hour);
  const azimuth = ((Math.atan2(east, north) / RAD) + 360) % 360;
  const polar = Math.acos(Math.max(-1, Math.min(1, up))) / RAD;
  return [radial, azimuth, Math.min(polar, maxPolar)];
}

/** At and above this zoom the light serves 3D buildings, not the globe atmosphere. */
export const STREET_LIGHT_ZOOM = 10;

const TWILIGHT_CAP_COUNT = 48;
const TWILIGHT_STEPS = Array.from({ length: TWILIGHT_CAP_COUNT }, (_, index) => -15 * index / (TWILIGHT_CAP_COUNT - 1));

function clipLongitude(points, boundary, keepRight) {
  const output = [];
  for (let index = 0; index < points.length; index++) {
    const previous = points[(index + points.length - 1) % points.length], current = points[index];
    const previousInside = keepRight ? previous[0] >= boundary : previous[0] <= boundary;
    const currentInside = keepRight ? current[0] >= boundary : current[0] <= boundary;
    if (previousInside !== currentInside) {
      const t = (boundary - previous[0]) / (current[0] - previous[0]);
      output.push([boundary, previous[1] + (current[1] - previous[1]) * t]);
    }
    if (currentInside) output.push(current);
  }
  return output;
}

/**
 * A night band is a spherical cap centred on the antisolar point. Building its
 * boundary directly avoids the missing-root/equinox discontinuities of solving
 * one latitude per longitude. Clip unwrapped rings at the dateline and close
 * pole-covering caps at their pole before passing them to MapLibre.
 */
function nightCap(sun, elevation, steps) {
  const latitude = -sun.latitude * RAD;
  const longitude = wrapLng(sun.longitude + 180);
  const radius = Math.min(89.99999, 90 + elevation) * RAD;
  const ring = [];
  for (let index = 0; index <= steps; index++) {
    const bearing = index / steps * Math.PI * 2;
    const lat = Math.asin(Math.max(-1, Math.min(1, Math.sin(latitude) * Math.cos(radius)
      + Math.cos(latitude) * Math.sin(radius) * Math.cos(bearing))));
    let lng = longitude + Math.atan2(Math.sin(bearing) * Math.sin(radius) * Math.cos(latitude),
      Math.cos(radius) - Math.sin(latitude) * Math.sin(lat)) / RAD;
    if (ring.length) lng = ring.at(-1)[0] + wrapLng(lng - ring.at(-1)[0]);
    ring.push([lng, Math.max(-89.99999, Math.min(89.99999, lat / RAD))]);
  }
  const coversNorth = Math.PI / 2 - latitude < radius;
  const coversSouth = Math.PI / 2 + latitude < radius;
  if (coversNorth || coversSouth) {
    const pole = coversNorth ? 89.99999 : -89.99999;
    ring.push([ring.at(-1)[0], pole], [ring[0][0], pole]);
  }
  const min = Math.min(...ring.map(point => point[0]));
  const max = Math.max(...ring.map(point => point[0]));
  const polygons = [];
  for (let world = Math.floor((min + 180) / 360); world <= Math.floor((max + 180) / 360); world++) {
    let clipped = clipLongitude(ring, -180 + world * 360, true);
    if (clipped.length) clipped = clipLongitude(clipped, 180 + world * 360, false);
    if (clipped.length < 3) continue;
    clipped = clipped.map(([lng, lat]) => [Math.max(-180, Math.min(180, lng - world * 360)), lat]);
    const area = clipped.reduce((sum, current, index) => {
      const next = clipped[(index + 1) % clipped.length];
      return sum + current[0] * next[1] - next[0] * current[1];
    }, 0);
    if (Math.abs(area) < 1e-8) continue;
    if (area < 0) clipped.reverse();
    clipped.push([...clipped[0]]);
    polygons.push([clipped]);
  }
  return polygons;
}

/** Legacy geometry reference for seam tests; runtime night lighting uses the GPU renderer. */
export function nightFeatures(sun, steps = 180) {
  const count = Math.max(36, Math.min(720, Math.round(steps) || 180));
  return { type: 'FeatureCollection', features: TWILIGHT_STEPS.map(elevation => ({
    type: 'Feature', properties: { elevation },
    geometry: { type: 'MultiPolygon', coordinates: nightCap(sun, elevation, count) },
  })) };
}

const DAY_MS = 86_400_000;

function timeValue(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T12:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date.getTime() : null;
  }
  const time = value instanceof Date ? value.getTime() : typeof value === 'number' ? value : NaN;
  return Number.isFinite(time) && Math.abs(time) <= 8.64e15 ? time : null;
}

/**
 * Match the selected UTC timestamp, including seasonal declination and equation
 * of time. An unwrapped nominal -360°/day phase retains travel direction across
 * midnight; the small astronomical correction matches subsolarPoint exactly.
 * The demo timestamp itself remains fictional, never recovered capture metadata.
 */
function timelineSunState(date, now) {
  const time = timeValue(date);
  if (time === null) return subsolarPoint(now);
  const solar = subsolarPoint(new Date(time));
  const nominal = 180 - time / DAY_MS * 360;
  return { latitude: solar.latitude, longitude: nominal + wrapLng(solar.longitude - nominal) };
}

export function timelineSunPoint(date, { now = new Date() } = {}) {
  const time = timeValue(date);
  return subsolarPoint(time === null ? now : new Date(time));
}

/** Smooth steps cross the dateline by the short route and never overshoot poles. */
export function interpolateSunPoint(from, to, progress) {
  const t = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  return {
    latitude: from.latitude + (to.latitude - from.latitude) * t,
    longitude: wrapLng(from.longitude + wrapLng(to.longitude - from.longitude) * t),
  };
}

/** The rendered ruler owns solar time; only discontinuous jumps need a brief blend. */
export function installSunlight(map, {
  now = () => new Date(), intervalMs = 60000,
  requestFrame = callback => requestAnimationFrame(callback),
  cancelFrame = id => cancelAnimationFrame(id),
  reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
  createNight = createGlobeNight,
} = {}) {
  let displayed = subsolarPoint(now()), target = { ...displayed };
  let timelineTime = null, phaseOffset = 0, frame = 0, blend = null;
  let disposed = false, styled = false, lastGlobeVisible = null, lastLightPosition = null;
  const container = map.getContainer?.(), night = createNight(map);
  const globeVisible = () => globeViewForMap(map).visibility > 0;
  const currentTarget = () => {
    const next = timelineSunState(timelineTime, now());
    return { ...next, longitude: timelineTime !== null ? next.longitude + phaseOffset
      : displayed.longitude + wrapLng(next.longitude - displayed.longitude) };
  };

  function update() {
    if (disposed || !styled) return;
    const isGlobe = globeVisible();
    const sun = isGlobe ? displayed : subsolarPoint(now());
    const position = map.getZoom() >= STREET_LIGHT_ZOOM
      ? localLightPositionFor(sun, { latitude: map.getCenter().lat, longitude: map.getCenter().lng })
      : lightPositionFor(sun);
    if (!lastLightPosition || position.some((value, index) => Math.abs(value - lastLightPosition[index]) > 1e-5)) {
      map.setLight({ ...map.getLight(), anchor: 'map', position, 'position-transition': { duration: 0, delay: 0 } });
      lastLightPosition = position;
    }
    lastGlobeVisible = isGlobe;
    if (container) {
      container.dataset.sunlightMode = timelineTime !== null ? 'timeline' : 'live';
      container.dataset.sunLongitude = wrapLng(sun.longitude).toFixed(2);
      container.dataset.sunUnwrappedLongitude = sun.longitude.toFixed(2);
      container.dataset.sunLatitude = sun.latitude.toFixed(2);
    }
    if (isGlobe) night.setSun({ longitude: wrapLng(displayed.longitude), latitude: displayed.latitude });
  }
  function stopAnimation() {
    if (frame) cancelFrame(frame);
    frame = 0; blend = null;
  }
  function tick(timestamp) {
    frame = 0;
    if (disposed || !blend) return;
    if (!globeVisible()) { displayed = { ...target }; blend = null; return; }
    if (blend.started === null) blend.started = timestamp - 1000 / 60;
    const t = Math.max(0, Math.min(1, (timestamp - blend.started) / blend.duration));
    const eased = t * t * (3 - 2 * t);
    displayed = { longitude: blend.from.longitude + (target.longitude - blend.from.longitude) * eased,
      latitude: blend.from.latitude + (target.latitude - blend.from.latitude) * eased };
    if (t === 1) { displayed = { ...target }; blend = null; }
    update();
    if (blend) frame = requestFrame(tick);
  }

  function setTimelineTime(date, { animate = true, continuous = false } = {}) {
    if (disposed) return;
    const time = timeValue(date), previousTime = timelineTime;
    if (time === previousTime) {
      if ((!animate || reducedMotion()) && frame) { stopAnimation(); displayed = { ...target }; update(); }
      return;
    }
    timelineTime = time;
    const raw = timelineSunState(time, now());
    const discontinuous = time === null || previousTime === null || Math.abs(time - previousTime) > 2 * DAY_MS;
    if (time !== null && discontinuous) phaseOffset = Math.round((displayed.longitude - raw.longitude) / 360) * 360;
    target = currentTarget();
    stopAnimation();
    if (!globeVisible() || !styled) { displayed = { ...target }; return; }
    if (!animate || reducedMotion() || (continuous && !discontinuous)) {
      // The rail already smooths input. Applying its presented timestamp directly
      // preserves a complete 360-degree day with zero secondary catch-up delay.
      displayed = { ...target }; update(); return;
    }
    // Date-picker jumps and All take the short orientation path, never hundreds
    // of skipped revolutions. A direct adjacent-day API call retains its turn.
    blend = { from: { ...displayed }, duration: discontinuous ? 220 : 160, started: null };
    frame = requestFrame(tick);
  }
  const addLayers = () => {
    if (disposed) return;
    styled = true; lastLightPosition = null;
    night.install(map.getStyle().layers.find(layer => layer.type === 'symbol')?.id);
    update();
  };
  const onMoveEnd = event => {
    if (event?.timelineFollow && globeVisible() === lastGlobeVisible) return;
    if (!frame) { target = currentTarget(); displayed = { ...target }; }
    update();
  };
  map.on('style.load', addLayers);
  if (map.isStyleLoaded()) addLayers();
  const onMove = () => { if (globeVisible() !== lastGlobeVisible) onMoveEnd({ timelineFollow: true }); };
  map.on('move', onMove);
  map.on('moveend', onMoveEnd);
  const timer = setInterval(() => {
    if (frame || disposed) return;
    target = currentTarget(); displayed = { ...target }; update();
  }, intervalMs);
  function destroy() {
    if (disposed) return;
    disposed = true; stopAnimation(); clearInterval(timer);
    map.off('move', onMove); map.off('moveend', onMoveEnd); map.off('style.load', addLayers); night.destroy();
  }
  return { setTimelineTime, destroy };
}
