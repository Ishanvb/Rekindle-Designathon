// Pure helpers for location sharing: freshness, relative times and distances.
// Kept free of DOM and map code so they can be unit tested.

/** A location counts as live when it updated within this window. */
export const LIVE_WINDOW_MS = 60_000;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** live: sharing and fresh. recent: sharing but stale. paused: not sharing (last known only). */
export function locationStatus({ sharing, updatedAt }, now = Date.now()) {
  if (!sharing) return 'paused';
  return now - updatedAt <= LIVE_WINDOW_MS ? 'live' : 'recent';
}

/** "Now", "4 min ago", "2 hr ago", "Yesterday", "3 days ago". Future times read as "Now". */
export function formatUpdated(updatedAt, now = Date.now()) {
  const elapsed = Math.max(0, now - updatedAt);
  if (elapsed < MINUTE) return 'Now';
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)} min ago`;
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)} hr ago`;
  const days = Math.floor(elapsed / DAY);
  return days === 1 ? 'Yesterday' : `${days} days ago`;
}

/** Short label for the marker callout and sheet status line. */
export function statusLabel(person, now = Date.now()) {
  const status = locationStatus(person, now);
  if (status === 'live') return 'Live';
  if (status === 'paused') return 'Not sharing';
  return `Updated ${formatUpdated(person.updatedAt, now).toLowerCase()}`;
}

/** Great-circle distance in metres between two { longitude, latitude } points. */
export function distanceMeters(a, b) {
  const radius = 6_371_000;
  const toRad = degrees => degrees * Math.PI / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "120 m", "1.4 km", "18 km". */
export function formatDistance(meters) {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  if (meters < 10_000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters / 1000)} km`;
}

/** Up to two initials for an avatar without a photo. */
export function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('');
}

/** True on iPhone, iPad and Mac, where Apple Maps is the native choice. */
export function prefersAppleMaps(userAgent = '', platform = '') {
  return /iPhone|iPad|iPod|Macintosh|Mac OS X/i.test(userAgent) || /^(iPhone|iPad|iPod|Mac)/i.test(platform);
}

/** Directions to the exact coordinates in Apple Maps or Google Maps. */
export function directionsUrl({ latitude, longitude }, apple = false) {
  const destination = `${latitude.toFixed(6)},${longitude.toFixed(6)}`;
  return apple
    ? `https://maps.apple.com/?daddr=${destination}`
    : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

/**
 * Groups screen points that sit within `radius` px of a group's running centre,
 * like Figma's comment clusters. Input order is kept; returns arrays of ids.
 */
export function clusterPoints(points, radius) {
  const groups = [];
  for (const point of points) {
    const group = groups.find(candidate => Math.hypot(candidate.x - point.x, candidate.y - point.y) <= radius);
    if (!group) { groups.push({ ids: [point.id], x: point.x, y: point.y }); continue; }
    group.ids.push(point.id);
    group.x += (point.x - group.x) / group.ids.length;
    group.y += (point.y - group.y) / group.ids.length;
  }
  return groups.map(group => group.ids);
}

/** Compact circle layouts keep a fourth slot for overflow when needed. */
export function clusterPreview(members, limit = 4) {
  const slots = Math.max(2, Math.floor(limit));
  const layout = members.length <= 1 ? 'single' : members.length === 2 ? 'pair' : members.length === 3 ? 'triangle' : 'square';
  if (members.length <= slots) return { visible: members.slice(), overflow: [], layout };
  return { visible: members.slice(0, slots - 1), overflow: members.slice(slots - 1), layout };
}

/** Smallest longitude interval containing a group, including date-line neighbors. */
export function locationClusterBounds(members) {
  const points = members.filter(person => Number.isFinite(person.longitude) && Math.abs(person.longitude) <= 180
    && Number.isFinite(person.latitude) && Math.abs(person.latitude) <= 90);
  if (!points.length) return null;
  const longitudes = points.map(person => ((person.longitude % 360) + 360) % 360).sort((a, b) => a - b);
  let gapIndex = 0, largestGap = -1;
  for (let index = 0; index < longitudes.length; index++) {
    const next = index === longitudes.length - 1 ? longitudes[0] + 360 : longitudes[index + 1];
    if (next - longitudes[index] > largestGap) { largestGap = next - longitudes[index]; gapIndex = index; }
  }
  let west = longitudes[(gapIndex + 1) % longitudes.length];
  let east = longitudes[gapIndex];
  if (east < west) east += 360;
  if (west >= 180) { west -= 360; east -= 360; }
  return [[west, Math.min(...points.map(person => person.latitude))],
    [east, Math.max(...points.map(person => person.latitude))]];
}

/** Screen-space separation for coincident people; never changes their coordinates. */
export function locationFanOffsets(count) {
  const total = Math.max(0, Math.floor(count));
  const columns = Math.min(3, total);
  const rows = Math.ceil(total / (columns || 1));
  return Array.from({ length: total }, (_, index) => {
    const row = Math.floor(index / columns);
    const rowCount = Math.min(columns, total - row * columns);
    return [(index % columns - (rowCount - 1) / 2) * 64, (row - (rows - 1) / 2) * 66];
  });
}

/** Only people within the same small real-world spot share an avatar group. */
export function colocatedPeople(people, radiusMeters = 15) {
  const groups = [];
  for (const person of people) {
    const group = groups.find(members => members.every(member => distanceMeters(member, person) <= radiusMeters));
    if (group) group.push(person); else groups.push([person]);
  }
  return groups.map(members => members.map(person => person.id));
}

/** Keep separate avatar buttons readable without merging their geographic anchors. */
export function separateLocationPoints(points, spacing = 48) {
  const placed = points.map(point => ({ ...point }));
  for (let pass = 0; pass < 16; pass++) {
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
      let dx = placed[j].x - placed[i].x, dy = placed[j].y - placed[i].y;
      const distance = Math.hypot(dx, dy);
      if (distance >= spacing) continue;
      if (distance < .01) { const angle = (i + j + 1) * 2.4; dx = Math.cos(angle); dy = Math.sin(angle); }
      const length = Math.hypot(dx, dy), push = (spacing - distance) * .5;
      const x = dx / length * push, y = dy / length * push;
      placed[i].x -= x; placed[i].y -= y; placed[j].x += x; placed[j].y += y;
    }
  }
  return new Map(placed.map((point, i) => [point.id, [point.x - points[i].x, point.y - points[i].y]]));
}
