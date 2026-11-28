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

/** Latitude at `lng` where the sun stands at `elevation`° (the terminator when 0). */
function boundaryLatitude(sun, lng, elevation) {
  const dec = Math.sign(sun.latitude || 1) * Math.max(Math.abs(sun.latitude), 0.3) * RAD; // avoid equinox degeneracy
  const A = Math.sin(dec);
  const B = Math.cos(dec) * Math.cos((lng - sun.longitude) * RAD);
  const R = Math.hypot(A, B);
  const s = Math.max(-1, Math.min(1, Math.sin(elevation * RAD) / R));
  const alpha = Math.atan2(B, A);
  for (const phi of [Math.asin(s) - alpha, Math.PI - Math.asin(s) - alpha]) {
    const p = Math.atan2(Math.sin(phi), Math.cos(phi)); // normalise to [-π, π]
    if (Math.abs(p) <= Math.PI / 2) return p / RAD;
  }
  return 0;
}

const TWILIGHT_STEPS = [0, -3, -6, -9, -12, -15]; // civil → astronomical twilight

/** Night hemisphere as stacked polygons, each darker band further past the terminator. */
export function nightFeatures(sun, steps = 180) {
  const nightPole = sun.latitude >= 0 ? -89.9 : 89.9; // the pole tilted away from the sun
  return {
    type: 'FeatureCollection',
    features: TWILIGHT_STEPS.map(elevation => {
      const edge = [];
      for (let i = 0; i <= steps; i += 1) {
        const lng = -180 + 360 * i / steps;
        edge.push([lng, Math.max(-89.9, Math.min(89.9, boundaryLatitude(sun, lng, elevation)))]);
      }
      return {
        type: 'Feature',
        properties: { elevation },
        geometry: { type: 'Polygon', coordinates: [[...edge, [180, nightPole], [-180, nightPole], edge[0]]] },
      };
    }),
  };
}

const DAY_MS = 86_400_000;
export const TIMELINE_SUN_DEGREES_PER_STEP = 48;
export const GLOBE_SUN_MAX_ZOOM = 7;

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
 * An art-directed time-travel cue, not historical time-of-day reconstruction.
 * Selected dates supply seasonal declination; the scrub phase turns the sun
 * visibly around the globe. Null/invalid dates restore actual current sunlight.
 */
export function timelineSunPoint(date, { now = new Date(), phase } = {}) {
  const real = subsolarPoint(now);
  const time = timeValue(date);
  if (time === null) return real;
  const seasonal = subsolarPoint(new Date(time));
  const todayNoon = Math.floor(now.getTime() / DAY_MS) * DAY_MS + DAY_MS / 2;
  const degrees = Number.isFinite(phase)
    ? Math.max(-100_000, Math.min(100_000, phase)) * TIMELINE_SUN_DEGREES_PER_STEP
    : (time - todayNoon) / DAY_MS * 35;
  return { latitude: Math.max(-23.5, Math.min(23.5, seasonal.latitude)), longitude: wrapLng(real.longitude + degrees) };
}

/** Smooth steps cross the dateline by the short route and never overshoot poles. */
export function interpolateSunPoint(from, to, progress) {
  const t = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  return {
    latitude: from.latitude + (to.latitude - from.latitude) * t,
    longitude: wrapLng(from.longitude + wrapLng(to.longitude - from.longitude) * t),
  };
}

/** Real sun at rest; a finite, interruptible globe-light sweep during time travel. */
export function installSunlight(map, {
  now = () => new Date(), intervalMs = 60000,
  requestFrame = callback => requestAnimationFrame(callback),
  cancelFrame = id => cancelAnimationFrame(id),
  reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
} = {}) {
  let displayed = subsolarPoint(now());
  let timeline = null;
  let frame = 0;
  let settleTimer = 0;
  let disposed = false;
  let styled = false;
  let lastNightAt = -Infinity;
  let lastNightPoint = null;
  const container = map.getContainer?.();
  const currentTarget = () => timeline ? timelineSunPoint(timeline.date, { now: now(), phase: timeline.phase }) : subsolarPoint(now());
  const globeVisible = () => map.getZoom() < GLOBE_SUN_MAX_ZOOM;

  function updateNight({ force = false, timestamp = Infinity } = {}) {
    if (!styled || !globeVisible()) return;
    // Source work is capped at 25fps while scrubbing. The shader's atmosphere
    // direction still follows each input frame; the shade catches the final stop.
    if (!force && timestamp - lastNightAt < 40) return;
    if (lastNightPoint && Math.abs(wrapLng(displayed.longitude - lastNightPoint.longitude)) < .02 && Math.abs(displayed.latitude - lastNightPoint.latitude) < .02) return;
    map.getSource('night')?.setData(nightFeatures(displayed));
    lastNightPoint = { ...displayed };
    lastNightAt = Number.isFinite(timestamp) ? timestamp : -Infinity;
  }

  function update({ force = false, timestamp = Infinity } = {}) {
    if (disposed || !styled) return;
    // Time travel only changes the distant globe. Nearby buildings keep real
    // local sunlight and the night overlay still stays below all labels.
    const sun = globeVisible() ? displayed : subsolarPoint(now());
    const position = map.getZoom() >= STREET_LIGHT_ZOOM
      ? localLightPositionFor(sun, { latitude: map.getCenter().lat, longitude: map.getCenter().lng })
      : lightPositionFor(sun);
    map.setLight({ ...map.getLight(), anchor: 'map', position, 'position-transition': { duration: 0, delay: 0 } });
    if (container) {
      container.dataset.sunlightMode = timeline ? 'timeline' : 'live';
      container.dataset.sunLongitude = sun.longitude.toFixed(2);
      container.dataset.sunLatitude = sun.latitude.toFixed(2);
    }
    updateNight({ force, timestamp });
  }

  function stopAnimation() {
    if (frame) cancelFrame(frame);
    frame = 0;
    clearTimeout(settleTimer);
    settleTimer = 0;
  }

  function setTimelineTime(date, { phase, animate = true } = {}) {
    if (disposed) return;
    const time = timeValue(date);
    timeline = time === null ? null : { date: time, phase };
    const target = currentTarget();
    stopAnimation();
    // At street zoom the input is merely remembered; scrubbing cannot rebuild
    // polygons, repoint building light, or start a hidden animation loop.
    if (!globeVisible() || !styled) { displayed = target; return; }
    if (!animate || reducedMotion()) {
      displayed = target;
      update({ force: date === null || reducedMotion(), timestamp: performance.now() });
      // One final bounded update ensures a rapid drag stop is not left stale.
      settleTimer = setTimeout(() => {
        settleTimer = 0;
        if (!disposed) updateNight({ force: true });
      }, 48);
      return;
    }
    const from = displayed;
    let started = null;
    const tick = timestamp => {
      frame = 0;
      if (disposed) return;
      if (started === null) started = timestamp;
      const progress = Math.min(1, Math.max(0, (timestamp - started) / 420));
      const eased = 1 - (1 - progress) ** 3;
      displayed = interpolateSunPoint(from, target, eased);
      update({ force: progress === 1, timestamp });
      if (progress < 1 && globeVisible()) frame = requestFrame(tick);
      else displayed = target;
    };
    frame = requestFrame(tick);
  }

  const addLayers = () => {
    if (disposed) return;
    styled = true;
    if (!map.getSource('night')) {
      map.addSource('night', { type: 'geojson', data: nightFeatures(displayed), tolerance: 0.5 });
      const firstLabel = map.getStyle().layers.find(layer => layer.type === 'symbol')?.id;
      map.addLayer({
        id: 'night-shade', type: 'fill', source: 'night', maxzoom: GLOBE_SUN_MAX_ZOOM,
        paint: {
          'fill-color': '#020a1c',
          'fill-antialias': false,
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 2, 0.16, 4.5, 0.1, 6.5, 0],
        },
      }, firstLabel);
    }
    lastNightPoint = null;
    update({ force: true });
  };
  const onMoveEnd = () => {
    if (!frame) displayed = currentTarget();
    update({ force: true });
  };
  map.on('style.load', addLayers);
  if (map.isStyleLoaded()) addLayers();
  map.on('moveend', onMoveEnd);
  const timer = setInterval(() => {
    if (frame || disposed) return;
    displayed = currentTarget();
    update({ force: true });
  }, intervalMs);
  function destroy() {
    if (disposed) return;
    disposed = true;
    stopAnimation();
    clearInterval(timer);
    map.off('moveend', onMoveEnd);
    map.off('style.load', addLayers);
  }
  return { setTimelineTime, destroy };
}
