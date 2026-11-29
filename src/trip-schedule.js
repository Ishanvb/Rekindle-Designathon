import { shiftDay } from './model.js';
import { PLACES } from './places.js';
import { distanceMeters } from './location-model.js';

// Scripted demo timeline for the uploaded trip media (user direction, 2026-11-28).
// Each item keeps its real capture metadata in sourceExperienceDate/capturedAt; the
// map shows it on a scripted demo day (dateSource 'demo', shown as "Demo date"):
//   today          Waterloo only (STC)          today-1      Kinton Ramen (place fixture)
//   today-8..-2    different parts of Toronto   today-17..-10 different places in India
//   today-23..-18  different places in Barcelona
// Earlier Toronto media (October) keep their real capture dates.
// Items with real GPS keep it; city-precision items get distinct named spots.

const spot = (name, longitude, latitude) => ({ name, longitude, latitude });
export const SPOTS = {
  barcelona: [
    spot('Sagrada Família', 2.1744, 41.4036), spot('Gothic Quarter', 2.1765, 41.3830),
    spot('Park Güell', 2.1527, 41.4145), spot('Barceloneta Beach', 2.1925, 41.3784),
    spot('Parc de la Ciutadella', 2.1874, 41.3880), spot('Mercat de la Boqueria', 2.1719, 41.3817),
    spot('Casa Batlló', 2.1650, 41.3916), spot('Montjuïc', 2.1590, 41.3639),
  ],
  delhi: [
    spot('India Gate', 77.2295, 28.6129), spot('Connaught Place', 77.2167, 28.6315),
    spot('Hauz Khas Village', 77.1926, 28.5535), spot('Chandni Chowk', 77.2303, 28.6506),
    spot('Lodhi Garden', 77.2197, 28.5931), spot('Qutub Minar', 77.1855, 28.5245),
    spot('Humayun’s Tomb', 77.2507, 28.5933), spot('Rajouri Garden', 77.1210, 28.6446),
  ],
  toronto: [
    spot('Kensington Market', -79.4005, 43.6547), spot('Distillery District', -79.3596, 43.6503),
    spot('Harbourfront', -79.3818, 43.6387), spot('High Park', -79.4637, 43.6465),
    spot('Yorkville', -79.3936, 43.6708), spot('Queen West', -79.4123, 43.6476),
    spot('St. Lawrence Market', -79.3716, 43.6487), spot('Liberty Village', -79.4196, 43.6378),
    spot('Chinatown', -79.3980, 43.6529), spot('Trinity Bellwoods Park', -79.4140, 43.6476),
  ],
};
const STC = spot('Science Teaching Complex', -80.5432, 43.4706);
// Local hours for a day's memories (morning → evening), with each city's UTC offset.
const HOURS = [10, 13, 16, 19, 21];
const UTC_OFFSET = { barcelona: 1, delhi: 5.5, toronto: -5, waterloo: -5 };

/** The scripted day range [first, last] (inclusive) per city, relative to today. */
export function scheduleRanges(today) {
  return {
    barcelona: [shiftDay(today, -23), shiftDay(today, -18)],
    delhi: [shiftDay(today, -17), shiftDay(today, -10)],
    toronto: [shiftDay(today, -8), shiftDay(today, -2)],
    waterloo: [today, today],
  };
}

const daysBetween = (first, last) => {
  const days = [];
  for (let day = first; day <= last; day = shiftDay(day, 1)) days.push(day);
  return days;
};

/** Spread one city's media over its scripted days, a few per day, at distinct places. */
function scheduleCity(items, cityId, first, last) {
  const days = daysBetween(first, last);
  const spots = SPOTS[cityId] || [STC];
  let spotIndex = 0;
  return items.map((item, index) => {
    const day = days[Math.floor(index * days.length / items.length)];
    const sameDay = items.filter((_, i) => days[Math.floor(i * days.length / items.length)] === day);
    const slot = sameDay.indexOf(item);
    const localHour = HOURS[Math.min(slot, HOURS.length - 1)] + (slot >= HOURS.length ? (slot - HOURS.length + 1) * .5 : 0);
    let utcHour = localHour - (UTC_OFFSET[cityId] ?? 0);
    const dayStart = Date.parse(`${day}T00:00:00Z`);
    utcHour = Math.max(.5, Math.min(23.5, utcHour));           // keep the card on its scripted UTC day
    const timestamp = Math.round(dayStart + utcHour * 3_600_000);
    let location = item.location;
    if (cityId === 'waterloo') {
      location = { ...item.location, longitude: STC.longitude, latitude: STC.latitude, placeName: STC.name, context: 'Waterloo' };
    } else if (item.locationPrecision !== 'exact') {
      const place = spots[spotIndex++ % spots.length];
      location = { ...item.location, longitude: place.longitude, latitude: place.latitude, placeName: place.name };
    }
    // A memory at a registered place belongs to it, so tapping it (or a stack of that
    // place's memories) opens the place's annotations view rather than a map view.
    const place = cityId === 'waterloo' ? PLACES.find(entry => entry.id === 'stc-waterloo')
      : PLACES.find(entry => distanceMeters(entry, location) < 40);
    return {
      ...item, location, ...(place ? { placeId: place.id } : {}), experienceDate: day, demoTimestamp: timestamp, dateSource: 'demo',
      sourceExperienceDate: item.sourceExperienceDate, sourceDateSource: 'capture-metadata',
    };
  });
}

/** Trip media on the scripted demo timeline. October Toronto media keep real dates. */
export function scheduleTripMedia(media, today) {
  const ranges = scheduleRanges(today);
  const byTime = [...media].sort((a, b) => a.demoTimestamp - b.demoTimestamp);
  const barcelonaFrom = Date.parse(`${ranges.barcelona[0]}T00:00:00Z`);
  const groups = { barcelona: [], delhi: [], toronto: [], waterloo: [] };
  const keep = [];
  for (const item of byTime) {
    if (item.cityId === 'waterloo') groups.waterloo.push(item);
    else if (item.cityId === 'barcelona' || item.cityId === 'delhi') groups[item.cityId].push(item);
    else if (item.demoTimestamp >= barcelonaFrom) groups.toronto.push(item);   // the later Toronto stay
    else keep.push(item);                                                      // October, real dates
  }
  return [
    ...keep,
    ...Object.entries(groups).flatMap(([cityId, items]) => items.length ? scheduleCity(items, cityId, ...ranges[cityId]) : []),
  ].sort((a, b) => a.demoTimestamp - b.demoTimestamp);
}
