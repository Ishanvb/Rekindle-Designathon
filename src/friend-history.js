import { DEMO_FRIENDS } from './demo-friends.js';
import { DEMO_GROUND_ROUTES } from './demo-ground-routes.js';
import { isCalendarDate, shiftDay } from './model.js';
import { createHistoryModel } from './location-history-model.js';
import { createTravelPlayback } from './travel-playback.js';

const DAY = 86_400_000, HOUR = 3_600_000;
const cached = (from, to) => Object.values(DEMO_GROUND_ROUTES).find(route => route.from === from && route.to === to).coordinates;
const campus = [-80.5432, 43.4706], uptown = [-80.5228, 43.4663], cinema = [-80.5225, 43.4655], union = [-79.3832, 43.6479];
const walk = [campus, ...cached('Science Teaching Complex', 'Kinton Ramen Waterloo'), uptown,
  ...cached('Kinton Ramen Waterloo', 'Princess Cinemas'), cinema];
const highway = [campus, ...cached('Union Station · Toronto', 'Science Teaching Complex').toReversed(), union];
const toronto = [union, ...cached('Union Station · Toronto', 'Pho Tien Thanh')];
const point = (coordinate, placeName, index) => ({ longitude: coordinate[0], latitude: coordinate[1], placeName, index });
const routeBetween = (from, to) => {
  const path = from.index <= to.index ? walk.slice(from.index, to.index + 1) : walk.slice(to.index, from.index + 1).reverse();
  return [[from.longitude, from.latitude], ...path, [to.longitude, to.latitude]];
};

/** Fictional routines on cached public OSM paths. Home areas are invented, never addresses. */
export function createFriendHistories({ startDate, endDate, friends = DEMO_FRIENDS }) {
  if (!isCalendarDate(startDate) || !isCalendarDate(endDate) || startDate > endDate) throw new TypeError('Expected a valid Friends history range');
  const photos = ['coffee-cafe-1.jpg', 'lake-reflection.jpg', 'toronto-waterfront-1.jpg', 'coffee-cafe-3.jpg', 'toronto-tower.jpg'];
  const memories = [], histories = new Map();
  friends.forEach((friend, friendIndex) => {
    const homeIndex = Math.round((.2 + friendIndex * .15) * (walk.length - 1));
    const home = point(walk[homeIndex], 'Home area · fictional demo', homeIndex);
    const schoolIndex = friendIndex * 20;
    const school = point(walk[schoolIndex], 'Campus · Waterloo', schoolIndex);
    const townIndex = walk.length - 1 - friendIndex * 12;
    const town = point(walk[townIndex], 'Uptown Waterloo', townIndex);
    const strollIndex = Math.round((.6 + friendIndex * .07) * (walk.length - 1));
    const stroll = point(walk[strollIndex], 'Waterloo afternoon walk', strollIndex);
    const samples = [];
    let dayIndex = 0;
    for (let day = startDate; day <= endDate; day = shiftDay(day, 1), dayIndex++) {
      const base = Date.parse(`${day}T00:00:00Z`);
      const trip = day !== endDate && (dayIndex + friendIndex * 5) % 18 === 7;
      const schedule = trip ? [
        [0, home], [7, home], [7.5, school], [8, school],
        [10, point(union, 'Union Station · Toronto'), 'drive', [...routeBetween(school, point(campus, 'Campus', 0)), ...highway]], [12, point(union, 'Union Station · Toronto')],
        [13, point(toronto.at(-1), 'Toronto afternoon'), 'drive', toronto], [17, point(toronto.at(-1), 'Toronto afternoon')],
        [18, point(union, 'Union Station · Toronto'), 'drive', toronto.toReversed()], [18.5, point(union, 'Union Station · Toronto')],
        [20.5, school, 'drive', [...highway.toReversed(), ...routeBetween(point(campus, 'Campus', 0), school)]], [21.5, home], [23.99, home],
      ] : [[0, home], [7.5, home], [9, school], [11.5, school], [12.25, town], [13.5, town],
        [14, stroll], [16.5, stroll], [18, home], [23.99, home]];
      const timeShift = friendIndex * .4 + dayIndex % 3 * .08;
      for (const [hour, location, mode, route] of schedule) {
        const previous = samples.at(-1), stationary = !previous || previous.longitude === location.longitude && previous.latitude === location.latitude;
        samples.push({ timestamp: Math.round(base + (hour === 0 || hour === 23.99 ? hour : hour + timeShift) * HOUR), ...location, demo: true,
          mode: stationary ? 'stay' : mode || 'walk',
          ...(!stationary ? { route: route || routeBetween(previous, location), routeSource: 'cached-openstreetmap-demo' } : {}),
        });
      }
      if (dayIndex % 4 === friendIndex || trip || day === endDate) {
        const location = trip ? point(toronto.at(-1), 'Toronto afternoon') : town;
        const src = `/assets/demo/${photos[trip ? 2 + friendIndex % 3 : (dayIndex + friendIndex) % 2 ? 0 : 3]}`;
        memories.push({ id: `friend-demo-${friend.id}-${day}`, type: 'photo', scope: 'friends',
          ownerId: friend.id, ownerName: friend.name, ownerPhoto: friend.photo, ownerColor: friend.color,
          src, thumbnail: src, title: `${friend.name} · ${trip ? 'Toronto afternoon' : 'Around Waterloo'}`,
          alt: `${friend.name}'s illustrative sample photo. Fictional Friends demo.`,
          experienceDate: day, demoTimestamp: Math.round(base + ((trip ? 13 : 12.25) + timeShift) * HOUR),
          location: { ...location, context: 'Fictional Friends demo; sample photo' },
          dateSource: 'demo', provenance: 'demo', locationSource: 'demo',
        });
      }
    }
    histories.set(friend.id, { startDate, endDate, samples });
  });
  return { histories, memories };
}

/** Smooth dated avatars with one finite shared frame loop; no camera or route layer. */
export function createFriendsHistoryPlayback({ fixture, onPosition }) {
  const models = new Map([...fixture.histories].map(([id, history]) => [id, createHistoryModel(history)]));
  const clocks = new Map([...models].map(([id, model]) => [id, createTravelPlayback({ initialCursor: model.cursorAtTime(null) })]));
  let frame = 0, last = null, time = null, disposed = false;
  function publish(id, settled) {
    const model = models.get(id), playback = clocks.get(id).getState();
    const position = model.atTime(settled ? time : model.timeAtCursor(playback.cursor));
    onPosition(id, position, playback);
  }
  function tick(now) {
    frame = 0;
    if (disposed) return;
    const dt = last === null ? 1 / 60 : Math.min(.05, Math.max(1 / 240, (now - last) / 1000));
    last = now;
    let active = false;
    for (const [id, clock] of clocks) {
      if (clock.getState().settled) continue;
      const state = clock.update(dt); publish(id, state.settled); active ||= !state.settled;
    }
    if (active) frame = requestAnimationFrame(tick); else last = null;
  }
  return {
    setTime(nextTime, { immediate = false, interacting = false, scrubVelocity = 0 } = {}) {
      if (disposed) return;
      const discontinuous = nextTime === null || time === null || Math.abs(nextTime - time) > 48 * HOUR;
      time = nextTime;
      let active = false;
      for (const [id, model] of models) {
        const state = clocks.get(id).setTarget(model.cursorAtTime(time), { immediate: immediate || discontinuous, interacting, scrubVelocity });
        if (state.settled) publish(id, true); else active = true;
      }
      if (active && !frame) { last = null; frame = requestAnimationFrame(tick); }
      if (!active && frame) { cancelAnimationFrame(frame); frame = 0; last = null; }
    },
    destroy() { disposed = true; cancelAnimationFrame(frame); frame = 0; },
  };
}
