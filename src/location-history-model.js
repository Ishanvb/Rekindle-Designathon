import { distanceMeters } from './location-model.js';

// Fictional travel on cached OSM paths, never device tracking or navigation.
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
    points.set(sample.timestamp, { ...sample, mode: MODES.has(sample.mode) ? sample.mode : 'stay',
      _path: ['walk', 'drive'].includes(sample.mode) ? preparePath(sample.route) : null, demo: true });
  }
  return [...points.values()].sort((a, b) => a.timestamp - b.timestamp);
}

const vector = point => [Math.cos(point.latitude * RAD) * Math.cos(point.longitude * RAD),
  Math.cos(point.latitude * RAD) * Math.sin(point.longitude * RAD), Math.sin(point.latitude * RAD)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = value => { const length = Math.hypot(...value); return value.map(component => component / length); };
const asPoint = ([longitude, latitude]) => ({ longitude, latitude });

/** Illustrative takeoff/cruise/landing envelope, in metres above the surface. */
export function flightAltitude(progress) {
  const t = clamp(progress, 0, 1);
  return 11000 * Math.sin(Math.PI * t) ** .65;
}

function preparePath(route) {
  if (!Array.isArray(route) || route.length < 2 || !route.every(point => Array.isArray(point) && validPoint(asPoint(point)))) return null;
  const distances = [0];
  for (let index = 1; index < route.length; index++) {
    distances.push(distances.at(-1) + distanceMeters(asPoint(route[index - 1]), asPoint(route[index])));
  }
  return distances.at(-1) > .01 ? { coordinates: route, distances, length: distances.at(-1) } : null;
}

function pathPosition(path, progress) {
  const distance = path.length * clamp(progress, 0, 1);
  let low = 0, high = path.distances.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (path.distances[middle] <= distance) low = middle; else high = middle - 1;
  }
  if (low === path.coordinates.length - 1) return { ...asPoint(path.coordinates[low]), index: low };
  const length = path.distances[low + 1] - path.distances[low];
  const t = length ? (distance - path.distances[low]) / length : 0;
  return { ...interpolateGreatCircle(asPoint(path.coordinates[low]), asPoint(path.coordinates[low + 1]), t), index: low };
}

function pathSection(path, start, end) {
  const a = pathPosition(path, start), b = pathPosition(path, end);
  const coordinates = [[a.longitude, a.latitude], ...path.coordinates.slice(a.index + 1, b.index + 1), [b.longitude, b.latitude]];
  return coordinates.filter((point, index) => !index || point[0] !== coordinates[index - 1][0] || point[1] !== coordinates[index - 1][1]);
}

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
  if (!to || timestamp === from.timestamp) return { longitude: from.longitude, latitude: from.latitude,
    mode: from.mode, placeName: from.placeName, timestamp, historical, demo: true };
  const progress = (timestamp - from.timestamp) / (to.timestamp - from.timestamp);
  // Mode belongs to the waypoint being arrived at. A stay is a true dwell, not
  // a slow slide between unrelated locations over days without any samples.
  const position = to.mode === 'stay' ? from : to._path ? pathPosition(to._path, progress) : interpolateGreatCircle(from, to, progress);
  return { longitude: position.longitude, latitude: position.latitude, timestamp,
    mode: to.mode, placeName: to.mode === 'stay' ? from.placeName : to.placeName,
    fromPlace: from.placeName, toPlace: to.placeName, progress,
    altitude: to.mode === 'flight' ? flightAltitude(progress) : 0, historical, demo: true };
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
      const altitude = from.length > 2 && to.length > 2 ? [from[2] + (to[2] - from[2]) * progress] : [];
      current.push([boundary, latitude, ...altitude]);
      if (current.length > 1) parts.push(current);
      current = [[-boundary, latitude, ...altitude], to];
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
    const steps = Math.max(2, Math.min(192, Math.ceil(angle / RAD * (end - start) / .65)));
    const coordinates = to._path ? pathSection(to._path, start, end) : Array.from({ length: steps + 1 }, (_, step) => {
      const progress = start + (end - start) * step / steps;
      const position = interpolateGreatCircle(from, to, progress);
      return to.mode === 'flight' ? [position.longitude, position.latitude, flightAltitude(progress)] : [position.longitude, position.latitude];
    });
    const previous = routes.at(-1);
    const last = previous?.coordinates.at(-1), first = coordinates[0];
    if (previous?.mode === to.mode && last && Math.abs(last[0] - first[0]) < 1e-7 && Math.abs(last[1] - first[1]) < 1e-7) {
      previous.coordinates.push(...coordinates.slice(1)); previous.endTime = from.timestamp + duration * end;
    } else routes.push({ coordinates, mode: to.mode, endTime: from.timestamp + duration * end });
  }
  return { type: 'FeatureCollection', features: routes.flatMap(route => splitAntimeridian(route.coordinates).map(coordinates => ({
    type: 'Feature', properties: { demo: true, mode: route.mode,
      recency: Math.exp(-(endTime - route.endTime) / (12 * 3_600_000)) }, geometry: { type: 'LineString', coordinates },
  }))) };
}

export function historyTrail(history, time, options) {
  return trailFor(prepareHistorySamples(history?.samples || history), time, options);
}

/** A short visual tail, roughly 70 screen pixels, rather than a multi-day route map. */
export function travelTailLength(position, zoom = 12) {
  const metresPerPixel = 40_075_016.7 * Math.cos(clamp(position?.latitude || 0, -85, 85) * RAD)
    / (512 * 2 ** (Number.isFinite(zoom) ? zoom : 12));
  const flight = position?.mode === 'flight' && position.altitude > 0;
  return clamp(metresPerPixel * 70, flight ? 20_000 : 120,
    flight ? 1_600_000 : position?.mode === 'drive' ? 3500 : 1500);
}

/** Prepare the data once for repeated gesture frames without sorting/copying each time. */
export function createHistoryModel(history) {
  const points = prepareHistorySamples(history?.samples || history);
  // A movement clock removes hours of stationary dwell from seek animations.
  // Interpolating this distance follows all road turns at a continuous pace,
  // rather than crawling through a night then jumping an entire street leg.
  const travel = [0];
  for (let index = 1; index < points.length; index++) {
    const to = points[index];
    const length = to.mode === 'stay' ? 0 : to._path?.length ?? distanceMeters(points[index - 1], to);
    travel.push(travel.at(-1) + length);
  }
  // Cursor boundaries let each short tail stop exactly at a runway without
  // sampling beyond the mode change or scanning the whole itinerary per frame.
  const flights = points.flatMap((point, index) => index && point.mode === 'flight' && travel[index] > travel[index - 1]
    ? [{ start: travel[index - 1], end: travel[index] }] : []);
  const boundaryIndex = (key, value, inclusive) => {
    let low = 0, high = flights.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (flights[middle][key] < value || (inclusive && flights[middle][key] === value)) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  function cursorAtTime(time) {
    if (!points.length) return 0;
    if (time === null || time === undefined) return travel.at(-1);
    let low = 0, high = points.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (points[middle].timestamp <= time) low = middle; else high = middle - 1;
    }
    if (low === points.length - 1) return travel[low];
    const t = clamp((time - points[low].timestamp) / (points[low + 1].timestamp - points[low].timestamp), 0, 1);
    return travel[low] + (travel[low + 1] - travel[low]) * t;
  }
  function timeAtCursor(cursor) {
    if (!points.length) return null;
    let low = 0, high = points.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (travel[middle] <= cursor) low = middle; else high = middle - 1;
    }
    if (low === points.length - 1) return points[low].timestamp;
    const length = travel[low + 1] - travel[low];
    const t = length ? clamp((cursor - travel[low]) / length, 0, 1) : 0;
    return points[low].timestamp + (points[low + 1].timestamp - points[low].timestamp) * t;
  }
  function tail(time, { lengthMeters = 1500, direction = 1 } = {}) {
    const empty = { type: 'FeatureCollection', features: [] };
    const head = atTime(points, time);
    if (!head?.historical || points.length < 2 || !Number.isFinite(lengthMeters) || lengthMeters <= 0) return empty;
    const cursor = cursorAtTime(time), sign = direction < 0 ? -1 : 1;
    let endCursor = clamp(cursor - sign * lengthMeters, 0, travel.at(-1));
    const flight = head.mode === 'flight' && head.altitude > 0;
    if (flight) {
      const leg = flights[boundaryIndex('start', cursor, true) - 1];
      if (leg) endCursor = clamp(endCursor, leg.start, leg.end);
    } else if (sign > 0) {
      const previousFlight = flights[boundaryIndex('end', cursor, true) - 1];
      if (previousFlight) endCursor = Math.max(endCursor, previousFlight.end);
    } else {
      const nextFlight = flights[boundaryIndex('start', cursor, false)];
      if (nextFlight) endCursor = Math.min(endCursor, nextFlight.start);
    }
    const distance = Math.abs(endCursor - cursor);
    if (distance < .1) return empty;
    const coordinate = point => [point.longitude, point.latitude, flight ? point.altitude || 0 : 0];
    const coordinates = [coordinate(head)];
    // Even distance samples bound work and remove the distracting street-by-street
    // mesh, while still taking every sample from the actual cached route.
    const steps = Math.min(72, Math.max(8, Math.ceil(distance / (flight ? 25_000 : 18))));
    for (let index = 1; index <= steps; index++) {
      const point = atTime(points, timeAtCursor(cursor + (endCursor - cursor) * index / steps));
      const next = coordinate(point), previous = coordinates.at(-1);
      if (distanceMeters(asPoint(previous), point) > .01) coordinates.push(next);
    }
    if (coordinates.length < 2) return empty;
    const parts = splitAntimeridian(coordinates.reverse());
    const lengths = parts.map(part => part.slice(1).reduce((sum, point, index) =>
      sum + distanceMeters(asPoint(part[index]), asPoint(point)), 0));
    const total = lengths.reduce((sum, length) => sum + length, 0);
    let travelled = 0;
    return { type: 'FeatureCollection', features: parts.map((part, index) => {
      const progressStart = total ? travelled / total : 0;
      travelled += lengths[index];
      return { type: 'Feature', properties: { demo: true, mode: flight ? 'flight' : 'walk',
        recency: 1, progressStart, progressEnd: total ? travelled / total : 1 },
        geometry: { type: 'LineString', coordinates: part } };
    }) };
  }
  return { atTime: time => atTime(points, time), trail: (time, options) => trailFor(points, time, options),
    tail, cursorAtTime, timeAtCursor };
}
