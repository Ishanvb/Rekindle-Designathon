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

/** Keeps the atmosphere glow and night shade in step with the real sun (updates each minute). */
export function installSunlight(map, { now = () => new Date(), intervalMs = 60000 } = {}) {
  const night = () => nightFeatures(subsolarPoint(now()));
  const update = () => {
    const sun = subsolarPoint(now());
    // Keep the active style's light colour/intensity (light vs dark mode); only aim it at the sun.
    // Globe zoom: the atmosphere reads the light in a whole-earth frame. Street zoom:
    // buildings read it locally, so aim it from the real sun's direction over the map centre.
    const position = map.getZoom() >= STREET_LIGHT_ZOOM
      ? localLightPositionFor(sun, { latitude: map.getCenter().lat, longitude: map.getCenter().lng })
      : lightPositionFor(sun);
    map.setLight({ ...map.getLight(), anchor: 'map', position });
  };
  const updateNight = () => map.getSource('night')?.setData(night());
  const addLayers = () => {
    if (!map.getSource('night')) {
      map.addSource('night', { type: 'geojson', data: night(), tolerance: 0.5 });
      // Above land, water and roads; below labels so names stay legible at night.
      const firstLabel = map.getStyle().layers.find(layer => layer.type === 'symbol')?.id;
      map.addLayer({
        id: 'night-shade', type: 'fill', source: 'night', maxzoom: 7,
        paint: {
          'fill-color': '#020a1c',
          'fill-antialias': false,
          // Six stacked bands compound to ~65% darkness; fades out as you zoom into a city.
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 2, 0.16, 4.5, 0.1, 6.5, 0],
        },
      }, firstLabel);
    }
    update();
  };
  map.on('style.load', addLayers);
  if (map.isStyleLoaded()) addLayers();
  // Re-aim after each move: crossing the street-light zoom, or panning to another city.
  map.on('moveend', update);
  const timer = setInterval(() => { update(); updateNight(); }, intervalMs);
  return () => { clearInterval(timer); map.off('moveend', update); };
}
