// Public demo waypoints, not device tracking or navigable street directions.
const RAD = Math.PI / 180;
const DAY = 86_400_000;
const MODES = new Set(['stay', 'walk', 'drive', 'flight']);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const validPoint = point => point && Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180
  && Number.isFinite(point.latitude) && Math.abs(point.latitude) <= 90;

/** Sort a copy, discard malformed samples, and let the last waypoint win a duplicate time. */
export function prepareHistorySamples(samples) {
  const points = new Map();
  for (const sample of Array.isArray(samples) ? samples : []) {
    if (!validPoint(sample) || !Number.isFinite(sample.timestamp) || Math.abs(sample.timestamp) > 8.64e15) continue;
    points.set(sample.timestamp, { ...sample, mode: MODES.has(sample.mode) ? sample.mode : 'stay', demo: true });
  }
  return [...points.values()].sort((a, b) => a.timestamp - b.timestamp);
}

const vector = point => [Math.cos(point.latitude * RAD) * Math.cos(point.longitude * RAD),
  Math.cos(point.latitude * RAD) * Math.sin(point.longitude * RAD), Math.sin(point.latitude * RAD)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = value => { const length = Math.hypot(...value); return value.map(component => component / length); };

/** Shortest surface arc, including a stable perpendicular choice at exact antipodes. */
export function interpolateGreatCircle(from, to, progress) {
  if (!validPoint(from) || !validPoint(to)) return null;
  const t = Number.isFinite(progress) ? clamp(progress, 0, 1) : 0;
  if (t === 0) return { longitude: from.longitude, latitude: from.latitude };
  if (t === 1) return { longitude: to.longitude, latitude: to.latitude };
  const a = vector(from), b = vector(to);
  const cosine = clamp(dot(a, b), -1, 1);
  const angle = Math.acos(cosine);
  let position;
  if (angle < 1e-7) position = a.map((component, index) => component * (1 - t) + b[index] * t);
  else if (Math.PI - angle < 1e-7) {
    const normal = normalize(cross(a, Math.abs(a[2]) < .9 ? [0, 0, 1] : [0, 1, 0]));
    const tangent = cross(normal, a);
    position = a.map((component, index) => component * Math.cos(Math.PI * t) + tangent[index] * Math.sin(Math.PI * t));
  } else {
    const first = Math.sin((1 - t) * angle) / Math.sin(angle);
    const second = Math.sin(t * angle) / Math.sin(angle);
    position = a.map((component, index) => component * first + b[index] * second);
  }
  return { longitude: Math.atan2(position[1], position[0]) / RAD,
    latitude: Math.atan2(position[2], Math.hypot(position[0], position[1])) / RAD };
}

function atTime(points, time) {
  if (!points.length || (time !== null && time !== undefined && !Number.isFinite(time))) return null;
  const historical = time !== null && time !== undefined;
  const timestamp = historical ? clamp(time, points[0].timestamp, points.at(-1).timestamp) : points.at(-1).timestamp;
  let low = 0, high = points.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (points[middle].timestamp <= timestamp) low = middle; else high = middle - 1;
  }
  const from = points[low], to = points[low + 1];
  if (!to || timestamp === from.timestamp) return { ...from, timestamp, historical, demo: true };
  const progress = (timestamp - from.timestamp) / (to.timestamp - from.timestamp);
  // Mode belongs to the waypoint being arrived at. A stay is a true dwell, not
  // a slow slide between unrelated locations over days without any samples.
  const position = to.mode === 'stay' ? from : interpolateGreatCircle(from, to, progress);
  return { longitude: position.longitude, latitude: position.latitude, timestamp,
    mode: to.mode, placeName: to.mode === 'stay' ? from.placeName : to.placeName,
    fromPlace: from.placeName, toPlace: to.placeName, progress, historical, demo: true };
}

export function historyAtTime(samples, time = null) {
  return atTime(prepareHistorySamples(samples), time);
}

export const locationAt = (history, time = null) => historyAtTime(history?.samples || history, time);

/** Break a geographic polyline at ±180°, never drawing a chord across the world. */
export function splitAntimeridian(coordinates) {
  if (!coordinates.length) return [];
  const parts = [];
  let current = [coordinates[0]];
  for (let index = 1; index < coordinates.length; index++) {
    const from = coordinates[index - 1], to = coordinates[index];
    if (Math.abs(to[0] - from[0]) > 180) {
      const boundary = from[0] >= 0 ? 180 : -180;
      const adjusted = to[0] + (from[0] >= 0 ? 360 : -360);
      const progress = (boundary - from[0]) / (adjusted - from[0]);
      const latitude = from[1] + (to[1] - from[1]) * progress;
      current.push([boundary, latitude]);
      if (current.length > 1) parts.push(current);
      current = [[-boundary, latitude], to];
    } else current.push(to);
  }
  if (current.length > 1) parts.push(current);
  return parts;
}

/** Last three days only: a reversible trailing route, never an accumulated life trail. */
function trailFor(points, time, { horizonMs = 3 * DAY } = {}) {
  const empty = { type: 'FeatureCollection', features: [] };
  if (time === null || time === undefined || !Number.isFinite(time)) return empty;
  if (points.length < 2) return empty;
  const endTime = clamp(time, points[0].timestamp, points.at(-1).timestamp);
  const startTime = endTime - (Number.isFinite(horizonMs) ? Math.max(0, horizonMs) : 3 * DAY);
  const routes = [];
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1], to = points[index];
    if (to.timestamp <= startTime || from.timestamp >= endTime || to.mode === 'stay') continue;
    const duration = to.timestamp - from.timestamp;
    const start = clamp((startTime - from.timestamp) / duration, 0, 1);
    const end = clamp((endTime - from.timestamp) / duration, 0, 1);
    if (end <= start) continue;
    const angle = Math.acos(clamp(dot(vector(from), vector(to)), -1, 1));
    if (angle < 1e-9) continue;
    const steps = Math.max(2, Math.min(160, Math.ceil(angle / RAD * (end - start) / 2)));
    const coordinates = Array.from({ length: steps + 1 }, (_, step) => {
      const position = interpolateGreatCircle(from, to, start + (end - start) * step / steps);
      return [position.longitude, position.latitude];
    });
    const previous = routes.at(-1);
    const last = previous?.at(-1), first = coordinates[0];
    if (last && Math.abs(last[0] - first[0]) < 1e-7 && Math.abs(last[1] - first[1]) < 1e-7) previous.push(...coordinates.slice(1));
    else routes.push(coordinates);
  }
  return { type: 'FeatureCollection', features: routes.flatMap(splitAntimeridian).map(coordinates => ({
    type: 'Feature', properties: { demo: true }, geometry: { type: 'LineString', coordinates },
  })) };
}

export function historyTrail(history, time, options) {
  return trailFor(prepareHistorySamples(history?.samples || history), time, options);
}

/** Prepare the data once for repeated gesture frames without sorting/copying each time. */
export function createHistoryModel(history) {
  const points = prepareHistorySamples(history?.samples || history);
  return { atTime: time => atTime(points, time), trail: (time, options) => trailFor(points, time, options) };
}
