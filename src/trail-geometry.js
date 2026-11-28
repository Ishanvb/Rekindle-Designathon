import { distanceMeters } from './location-model.js';
const RAD = Math.PI / 180;
export const TRAIL_STRIDE = 11;
export const trailMercator = ([longitude, latitude, altitude = 0]) => [(longitude + 180) / 360,
  (1 - Math.log(Math.tan(Math.PI / 4 + Math.max(-85.05, Math.min(85.05, latitude)) * RAD / 2)) / Math.PI) / 2, altitude];

/** Ribbon centreline and point come from one presented-time snapshot. */
export function buildTrailGeometry(route, position, tile = { x: 0, y: 0, z: 0 }) {
  const count = 2 ** tile.z;
  const local = coordinate => {
    const [x, y, altitude] = trailMercator(coordinate);
    return [(x * count - tile.x) * 8192, (y * count - tile.y) * 8192, altitude];
  };
  const ground = [], flight = [];
  for (const feature of route.features) {
    const isFlight = feature.properties.mode === 'flight';
    const source = feature.geometry.coordinates;
    if (source.length < 2) continue;
    const lengths = [0];
    for (let i = 1; i < source.length; i++) lengths.push(lengths.at(-1) + distanceMeters(
      { longitude: source[i - 1][0], latitude: source[i - 1][1] }, { longitude: source[i][0], latitude: source[i][1] }));
    const total = lengths.at(-1);
    if (total < .01) continue;
    const points = source.map(point => local([point[0], point[1], isFlight ? point[2] || 0 : 2]));
    const recency = Math.max(0, Math.min(1, feature.properties.recency ?? 1));
    const start = feature.properties.progressStart ?? 0, end = feature.properties.progressEnd ?? recency;
    const values = isFlight ? flight : ground;
    const vertex = (i, side) => values.push(...points[i], ...points[Math.max(0, i - 1)], ...points[Math.min(points.length - 1, i + 1)], side, start + lengths[i] / total * (end - start));
    for (let i = 1; i < points.length; i++) {
      if ([points[i - 1], points[i]].some(p => Math.abs(p[0]) > 30000 || Math.abs(p[1]) > 30000)) continue;
      vertex(i - 1, -1); vertex(i - 1, 1); vertex(i, -1);
      vertex(i, -1); vertex(i - 1, 1); vertex(i, 1);
    }
  }
  const airborne = position?.mode === 'flight' && position.altitude > 0;
  let pointAltitude = airborne ? position.altitude : 2;
  // At exact takeoff/landing the sample's mode can describe the completed leg.
  // Use a coincident ribbon head's rendering height so a ground/flight boundary
  // cannot split a z=2 road head from a z=0 airport dot.
  const lastFeature = route.features.at(-1), head = lastFeature?.geometry.coordinates.at(-1);
  if (head && head[0] === position?.longitude && head[1] === position?.latitude) {
    pointAltitude = lastFeature.properties.mode === 'flight' ? head[2] || 0 : 2;
  }
  const candidate = position?.historical ? local([position.longitude, position.latitude, pointAltitude]) : null;
  // Out-of-tile values can be interpreted as special pole vertices by the SDK.
  const point = candidate && Math.abs(candidate[0]) <= 30000 && Math.abs(candidate[1]) <= 30000 ? candidate : null;
  return { ground: new Float32Array(ground), flight: new Float32Array(flight), point,
    airborne: Boolean(point && airborne) };
}
