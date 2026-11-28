// Text for a group of friends shown as one marker when zoomed out, e.g.
// "4+ friends · 1.2 miles away" or "3+ friends · with you" (DECISIONS,
// "Friend clusters: one photo, curved count and distance").

const EARTH_RADIUS_MILES = 3958.8;
export const WITH_YOU_MILES = 0.1;   // closer than ~160 m counts as being with you

/** Great-circle distance in miles between two {latitude, longitude} points. */
export function distanceMiles(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "1.2 miles away", "1 mile away", "14 miles away", or "with you". */
export function distanceText(miles) {
  if (!Number.isFinite(miles) || miles < WITH_YOU_MILES) return 'with you';
  const rounded = miles < 10 ? Math.round(miles * 10) / 10 : Math.round(miles);
  return `${rounded} ${rounded === 1 ? 'mile' : 'miles'} away`;
}

/**
 * Label parts for a cluster. `members` may include you (`self: true`); the count is
 * friends only, and the distance is from you to the group's centre.
 */
export function clusterLabel(members, self) {
  const friends = members.filter(person => !person.self);
  const count = `${friends.length}+ ${friends.length === 1 ? 'friend' : 'friends'}`;
  if (!self || members.some(person => person.self)) return { count, distance: 'with you' };
  const centre = {
    latitude: friends.reduce((sum, p) => sum + p.latitude, 0) / friends.length,
    longitude: friends.reduce((sum, p) => sum + p.longitude, 0) / friends.length,
  };
  return { count, distance: distanceText(distanceMiles(self, centre)) };
}

/** The friend whose photo represents the group: someone with a photo, live sharers first. */
export function clusterFace(members) {
  const friends = members.filter(person => !person.self);
  const pool = friends.length ? friends : members;
  return pool.find(p => p.photo && p.live) || pool.find(p => p.photo) || pool.find(p => p.live) || pool[0];
}
