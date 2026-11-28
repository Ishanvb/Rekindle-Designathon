import { PLACES } from './places.js';
import { isCalendarDate, localToday, shiftDay } from './model.js';
import { distanceMeters } from './location-model.js';

// Entirely fictional daily location history for testing the timeline. Public
// coordinates are approximate; these timestamps are scenario UTC, not GPS,
// photo metadata, evidence of travel, or reconstructed local capture times.
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const epoch = (day, hour = 0) => Date.parse(`${day}T00:00:00Z`) + hour * HOUR;
const place = id => {
  const entry = PLACES.find(candidate => candidate.id === id);
  return { longitude: entry.longitude, latitude: entry.latitude, placeName: entry.name };
};
const spot = (placeName, longitude, latitude) => ({ placeName, longitude, latitude });

const TORONTO = spot('Union Station · Toronto', -79.3832, 43.6479);
const BARCELONA = spot('Plaça de Catalunya · Barcelona', 2.1701, 41.3870);
const DELHI = spot('Connaught Place · New Delhi', 77.2167, 28.6315);
const WATERLOO = place('stc-waterloo');
const YYZ = spot('Toronto Pearson Airport · demo terminal', -79.6248, 43.6810);
const BCN = spot('Barcelona Airport · demo terminal', 2.0785, 41.2974);
const DEL = spot('Delhi Airport · demo terminal', 77.0999, 28.5562);

const CITIES = {
  toronto: { base: TORONTO, visits: [place('pho-tien-thanh'), place('biidaasige-park'), place('basecamp-bloor-west'), place('glen-baillie')] },
  barcelona: { base: BARCELONA, visits: [place('sagrada-familia'), place('encants-flea-market'), place('quadriga-aurora'), place('nevermind-pub')] },
  delhi: { base: DELHI, visits: [place('dlf-emporio'), place('gola-sizzlers'), place('palm-green')] },
  waterloo: { base: WATERLOO, visits: [place('kinton-ramen-waterloo'), place('princess-cinemas'), WATERLOO] },
};

/**
 * mode describes the movement ARRIVING at a sample. A departure is a stay
 * sample at its departure timestamp, followed by the travelling arrival.
 * Interpolate only travel intervals; repeated stay endpoints preserve dwell.
 */
export function createDemoLocationHistory({ today = localToday() } = {}) {
  if (!isCalendarDate(today)) throw new TypeError('Expected a valid local calendar day');
  const year = Number(today.slice(0, 4));
  // Allow the complete trip and the two-day Waterloo ending to fit even when
  // viewing the prototype early in a calendar year or before October 7.
  const summerYear = today < `${year}-10-07` ? year - 1 : year;
  const date = monthDay => `${summerYear}-${monthDay}`;
  const startDate = date('08-12');
  const endDate = today;
  const samples = [];

  function add(timestamp, location, mode) {
    const previous = samples.at(-1);
    if (previous && timestamp < previous.timestamp) throw new RangeError('Demo history must advance in time');
    const distance = previous ? distanceMeters(previous, location) : 0;
    if (previous && timestamp === previous.timestamp) {
      if (distance < 1) return;
      throw new RangeError('A demo location cannot jump at the same timestamp');
    }
    const arrivalMode = distance < 1 ? 'stay' : mode || (distance <= 2500 ? 'walk' : 'drive');
    samples.push({ timestamp, ...location, mode: arrivalMode, demo: true });
  }

  function cityDays(cityName, start, end) {
    if (end < start) throw new RangeError('Demo trip does not fit the requested date');
    const city = CITIES[cityName];
    add(start, city.base);
    const firstDay = Math.floor(start / DAY) * DAY;
    for (let dayStart = firstDay, index = 0; dayStart <= end; dayStart += DAY, index++) {
      const first = city.visits[index % city.visits.length];
      const second = city.visits[(index + 1) % city.visits.length];
      const third = city.visits[(index + 2) % city.visits.length];
      // Paired identical locations give several hours of real dwell, including
      // the whole night. Travel is interpolated between public-place stops.
      const schedule = [
        [0, city.base], [7.5, city.base], [9, first], [12, first],
        [13.5, second], [16, second], [18, third], [20.5, third],
        [22.5, city.base], [24 - 1 / 60, city.base],
      ];
      for (const [hour, location] of schedule) {
        const timestamp = dayStart + hour * HOUR;
        if (timestamp > start && timestamp < end) add(timestamp, location);
      }
    }
    add(end, city.base);
  }

  cityDays('toronto', epoch(startDate), epoch(date('08-13'), 17));
  add(epoch(date('08-13'), 20), YYZ, 'drive');
  add(epoch(date('08-13'), 22), YYZ);
  add(epoch(date('08-14'), 6), BCN, 'flight'); // 8-hour overnight transatlantic flight.
  add(epoch(date('08-14'), 7), BCN);
  cityDays('barcelona', epoch(date('08-14'), 8), epoch(date('09-19'), 15));
  add(epoch(date('09-19'), 17), BCN, 'drive');
  add(epoch(date('09-19'), 20), BCN);
  add(epoch(date('09-20'), 5), DEL, 'flight'); // 9-hour illustrative journey.
  add(epoch(date('09-20'), 6.5), DEL);
  cityDays('delhi', epoch(date('09-20'), 8), epoch(date('10-04'), 4));
  add(epoch(date('10-04'), 5), DEL, 'drive');
  add(epoch(date('10-04'), 8), DEL);
  add(epoch(date('10-04'), 22), YYZ, 'flight'); // 14-hour return flight.
  add(epoch(date('10-04'), 23), YYZ);

  const waterlooDay = shiftDay(today, -1);
  cityDays('toronto', epoch(date('10-05')), epoch(waterlooDay, 8));
  add(epoch(waterlooDay, 10), WATERLOO, 'drive'); // 2-hour Toronto–Waterloo transfer.
  cityDays('waterloo', epoch(waterlooDay, 10), epoch(today, 18));

  return { startDate, endDate, samples };
}
