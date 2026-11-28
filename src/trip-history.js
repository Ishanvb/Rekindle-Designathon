import { PLACES, CITIES } from './places.js';
import { isCalendarDate, localToday, shiftDay } from './model.js';
import { distanceMeters } from './location-model.js';

// The blue dot's history, driven by the uploaded trip media (src/trip-media.js):
// the dot stands where each photo/video was captured at its capture time, flies
// between Toronto, Barcelona and New Delhi when the photos change city, and visits
// the registered places (src/places.js) during the matching stay so place memories
// keep their positions. Movement between captures is interpolated (straight or
// great-circle), not a GPS trace; times between photos are an approximation.
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const FLIGHT_KM_PER_HOUR = 820;
const cityById = new Map(CITIES.map(city => [city.id, city]));

const utcDay = timestamp => new Date(timestamp).toISOString().slice(0, 10);
const point = (longitude, latitude, placeName) => ({ longitude, latitude, placeName });

/** Waypoints from media: one per capture, sorted by time. */
export function mediaWaypoints(media) {
  return media.filter(item => Number.isFinite(item.demoTimestamp) && item.location)
    .map(item => ({ timestamp: item.demoTimestamp, city: item.cityId,
      ...point(item.location.longitude, item.location.latitude, `${item.location.placeName} · ${item.location.context}`) }))
    .sort((a, b) => a.timestamp - b.timestamp);
}

/** Contiguous stays in one city: [{ city, start, end }]. */
export function cityStays(waypoints) {
  const stays = [];
  for (const waypoint of waypoints) {
    const last = stays.at(-1);
    if (last && last.city === waypoint.city) last.end = waypoint.timestamp;
    else stays.push({ city: waypoint.city, start: waypoint.timestamp, end: waypoint.timestamp });
  }
  return stays;
}

/**
 * Registered-place visits spread over each city's stays (Toronto places alternate
 * between the two Toronto stays). Waterloo places close the trip: the day before
 * `today` and today, ending at STC.
 */
export function placeVisits(waypoints, today) {
  const stays = cityStays(waypoints);
  const visits = [];
  const placesIn = cityId => PLACES.filter(place => place.city === cityId);
  for (const cityId of ['toronto', 'barcelona', 'delhi']) {
    const cityStaysList = stays.filter(stay => stay.city === cityId && stay.end - stay.start > 6 * HOUR);
    if (!cityStaysList.length) continue;
    placesIn(cityId).forEach((place, index) => {
      const stay = cityStaysList[index % cityStaysList.length];
      const slots = placesIn(cityId).filter((_, i) => i % cityStaysList.length === index % cityStaysList.length).length;
      const order = Math.floor(index / cityStaysList.length);
      const timestamp = Math.round(stay.start + (stay.end - stay.start) * (order + 1) / (slots + 1));
      visits.push({ timestamp, city: cityId, ...point(place.longitude, place.latitude, place.name), placeId: place.id });
    });
  }
  // Waterloo ending: drive over the day before today, end at STC today.
  const lastMedia = waypoints.filter(waypoint => waypoint.city !== 'waterloo').at(-1)?.timestamp ?? Date.parse(`${today}T12:00:00Z`);
  const yesterday = Math.max(lastMedia + 4 * HOUR, Date.parse(`${shiftDay(today, -1)}T17:00:00Z`));
  const waterloo = ['princess-cinemas', 'kinton-ramen-waterloo'].map(id => PLACES.find(place => place.id === id)).filter(Boolean);
  waterloo.forEach((place, index) => visits.push({ timestamp: yesterday + index * 2 * HOUR, city: 'waterloo',
    ...point(place.longitude, place.latitude, place.name), placeId: place.id }));
  const stc = PLACES.find(place => place.id === 'stc-waterloo');
  if (stc) visits.push({ timestamp: Math.max(yesterday + 6 * HOUR, Date.parse(`${today}T14:00:00Z`)), city: 'waterloo',
    ...point(stc.longitude, stc.latitude, stc.name), placeId: stc.id });
  return visits;
}

/**
 * History samples for the location-history layer: `stay` samples hold position,
 * the next sample's mode ('walk' | 'drive' | 'flight') describes the movement into it.
 */
export function createTripHistory({ media, today = localToday() } = {}) {
  if (!isCalendarDate(today)) throw new TypeError('Expected a valid local calendar day');
  const captures = mediaWaypoints(media || []);
  if (!captures.length) throw new TypeError('Expected dated trip media');
  const waypoints = [...captures, ...placeVisits(captures, today)].sort((a, b) => a.timestamp - b.timestamp);
  const samples = [];
  const add = (timestamp, location, mode) => {
    const previous = samples.at(-1);
    if (previous && timestamp <= previous.timestamp) timestamp = previous.timestamp + MINUTE;
    samples.push({ timestamp, longitude: location.longitude, latitude: location.latitude,
      placeName: location.placeName, mode, demo: true });
  };
  add(waypoints[0].timestamp - 2 * HOUR, waypoints[0], 'stay');
  add(waypoints[0].timestamp, waypoints[0], 'stay');
  for (let index = 1; index < waypoints.length; index++) {
    const from = samples.at(-1), to = waypoints[index];
    const metres = distanceMeters(from, to);
    const gap = to.timestamp - from.timestamp;
    if (metres < 1) { add(to.timestamp, to, 'stay'); continue; }
    let mode, travel;
    if (metres > 300_000) {
      mode = 'flight';
      travel = (metres / 1000 / FLIGHT_KM_PER_HOUR + .75) * HOUR;
    } else if (metres > 2500) {
      mode = 'drive';
      travel = metres / (metres > 30_000 ? 25 : 9) * 1000;            // ~90 km/h highway, ~32 km/h city
    } else {
      mode = 'walk';
      travel = metres / 1.35 * 1000;
    }
    // Arrive a little before the capture (2 h before for flights), never before leaving.
    const settle = mode === 'flight' ? 2 * HOUR : 10 * MINUTE;
    travel = Math.max(5 * MINUTE, Math.min(travel, gap - 2 * MINUTE));
    const arrive = Math.max(from.timestamp + travel + MINUTE, Math.min(to.timestamp - MINUTE, to.timestamp - settle));
    const depart = arrive - travel;
    if (depart > from.timestamp + MINUTE) add(depart, from, 'stay');
    add(arrive, to, mode);
    if (to.timestamp > arrive) add(to.timestamp, to, 'stay');
  }
  const endOfToday = Date.parse(`${today}T23:59:00Z`);
  if (endOfToday > samples.at(-1).timestamp) add(endOfToday, samples.at(-1), 'stay');
  return { startDate: utcDay(samples[0].timestamp), endDate: today, samples };
}

export { cityById as tripCities };
