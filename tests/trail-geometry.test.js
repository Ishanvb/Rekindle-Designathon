import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrailGeometry, trailMercator, TRAIL_STRIDE } from '../src/trail-geometry.js';
import { createHistoryModel } from '../src/location-history-model.js';

const HOUR = 3_600_000;
const road = [{ longitude: -79.4, latitude: 43.65, timestamp: 0, mode: 'stay' },
  { longitude: -79.39, latitude: 43.66, timestamp: HOUR, mode: 'walk',
    route: [[-79.4, 43.65], [-79.4, 43.66], [-79.39, 43.66]] }];
const flight = [{ longitude: -79.6248, latitude: 43.681, timestamp: 0, mode: 'stay' },
  { longitude: 2.0785, latitude: 41.2974, timestamp: 8 * HOUR, mode: 'flight' }];
const vertex = (data, index) => Array.from(data.slice(index * TRAIL_STRIDE, (index + 1) * TRAIL_STRIDE));
const head = data => vertex(data, data.length / TRAIL_STRIDE - 1).slice(0, 3);
const tileAt = (position, z) => {
  const [x, y] = trailMercator([position.longitude, position.latitude]);
  return { x: Math.floor(x * 2 ** z), y: Math.floor(y * 2 ** z), z };
};

test('street trail and dot share exact GPU coordinates at globe and high-zoom tile precision', () => {
  const model = createHistoryModel(road);
  // Reversing the requested time uses the same historical geometry, not a
  // predicted line endpoint or a separately eased dot.
  for (const time of [.2, .6, .9, .4, .7].map(t => t * HOUR)) {
    const position = model.atTime(time), route = model.trail(time);
    for (const tile of [{ x: 0, y: 0, z: 0 }, tileAt(position, 12)]) {
      const geometry = buildTrailGeometry(route, position, tile);
      assert.ok(geometry.ground.length > 0);
      assert.deepEqual(head(geometry.ground), geometry.point.map(Math.fround));
      assert.equal(geometry.point[2], 2);
      assert.equal(geometry.airborne, false);
      assert.ok([...geometry.ground, ...geometry.point].every(Number.isFinite));
      assert.equal(geometry.flight.length, 0);
    }
  }
});

test('raised flight ribbon ends at the same altitude and coordinates as its dot, forward or backward', () => {
  const model = createHistoryModel(flight);
  for (const time of [1, 3, 6, 4, 2].map(hours => hours * HOUR)) {
    const position = model.atTime(time);
    const geometry = buildTrailGeometry(model.trail(time), position);
    assert.deepEqual(head(geometry.flight), geometry.point.map(Math.fround));
    assert.equal(geometry.airborne, true);
    assert.ok(geometry.point[2] > 0 && geometry.point[2] <= 11000);
    assert.ok([...geometry.flight, ...geometry.point].every(Number.isFinite));
    assert.equal(geometry.ground.length, 0);
  }
});

test('taper progress follows cumulative distance monotonically from transparent tail to the recent head', () => {
  const coordinates = [[0, 0], [.001, 0], [.001, .003], [.002, .003]];
  const route = { features: [{ properties: { mode: 'walk', recency: .6 }, geometry: { coordinates } }] };
  const geometry = buildTrailGeometry(route, { historical: true, mode: 'walk', longitude: .002, latitude: .003 });
  const progress = [vertex(geometry.ground, 0)[10]];
  for (let index = 5; index < geometry.ground.length / TRAIL_STRIDE; index += 6) progress.push(vertex(geometry.ground, index)[10]);
  assert.equal(progress[0], 0);
  assert.equal(progress.at(-1), Math.fround(.6));
  assert.ok(progress.every((value, index) => value >= 0 && value <= .600001 && (!index || value > progress[index - 1])));
  assert.ok(progress[2] - progress[1] > (progress[1] - progress[0]) * 2.9, 'taper advances by distance, not number of street corners');
  assert.deepEqual(head(geometry.ground), geometry.point.map(Math.fround));
});

test('dateline flights retain finite split ribbons and an exact current head without a world-spanning segment', () => {
  const model = createHistoryModel([{ longitude: 179, latitude: 10, timestamp: 0, mode: 'stay' },
    { longitude: -179, latitude: 11, timestamp: HOUR, mode: 'flight' }]);
  const position = model.atTime(.8 * HOUR), route = model.trail(.8 * HOUR);
  assert.equal(route.features.length, 2);
  const geometry = buildTrailGeometry(route, position);
  assert.deepEqual(head(geometry.flight), geometry.point.map(Math.fround));
  for (let start = 0; start < geometry.flight.length / TRAIL_STRIDE; start += 6) {
    const a = vertex(geometry.flight, start), b = vertex(geometry.flight, start + 5);
    assert.ok(Math.abs(a[0] - b[0]) < 100, 'a dateline part never connects across the whole globe');
    assert.ok(a.every(Number.isFinite) && b.every(Number.isFinite));
  }
});

test('empty/current snapshots omit the historical dot and distant local segments are clipped safely', () => {
  const empty = buildTrailGeometry({ features: [] }, { historical: false, longitude: 0, latitude: 0 });
  assert.equal(empty.point, null); assert.equal(empty.airborne, false);
  assert.equal(empty.ground.length, 0); assert.equal(empty.flight.length, 0);
  const model = createHistoryModel(road), position = model.atTime(HOUR);
  const distant = buildTrailGeometry(model.trail(HOUR), position, { x: 0, y: 0, z: 12 });
  assert.equal(distant.ground.length, 0);
  assert.equal(distant.point, null, 'offscreen historical points cannot become bogus pole vertices');
  for (const latitude of [-90, 90]) assert.ok(trailMercator([0, latitude]).every(Number.isFinite));
});
