import test from 'node:test';
import assert from 'node:assert/strict';
import { createHistoryModel } from '../src/location-history-model.js';
import { distanceMeters } from '../src/location-model.js';

const HOUR = 3_600_000;
const a = { longitude: 0, latitude: 0 };
const corner = { longitude: 0, latitude: .01 };
const b = { longitude: .02, latitude: .01 };
const c = { longitude: .02, latitude: .02 };
const samples = [
  { ...a, timestamp: 0, mode: 'stay' },
  { ...a, timestamp: 8 * HOUR, mode: 'stay' },
  { ...b, timestamp: 9 * HOUR, mode: 'walk', route: [[0, 0], [0, .01], [.02, .01]] },
  { ...b, timestamp: 30 * HOUR, mode: 'stay' },
  { ...c, timestamp: 31 * HOUR, mode: 'drive', route: [[.02, .01], [.02, .02]] },
  { ...c, timestamp: 50 * HOUR, mode: 'stay' },
];
const firstLength = distanceMeters(a, corner) + distanceMeters(corner, b);
const secondLength = distanceMeters(b, c);
const near = (actual, expected, tolerance = 1e-6) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`);

test('the seek clock counts route distance while assigning no travel to stationary dwell', () => {
  const original = JSON.stringify(samples), model = createHistoryModel({ samples });
  for (const time of [0, 3 * HOUR, 8 * HOUR]) near(model.cursorAtTime(time), 0);
  for (const time of [9 * HOUR, 15 * HOUR, 30 * HOUR]) near(model.cursorAtTime(time), firstLength);
  for (const time of [31 * HOUR, 40 * HOUR, null]) near(model.cursorAtTime(time), firstLength + secondLength);
  assert.equal(model.timeAtCursor(0), 8 * HOUR, 'seeking starts at departure rather than crawling through overnight dwell');
  assert.equal(model.timeAtCursor(firstLength), 30 * HOUR, 'the next movement starts after the intermediate dwell');
  assert.equal(model.timeAtCursor(firstLength + secondLength), 50 * HOUR, 'the final cursor reaches the latest endpoint');
  assert.equal(model.atTime(15 * HOUR).timestamp, 15 * HOUR, 'direct presentation still preserves exact time within a dwell');
  assert.equal(JSON.stringify(samples), original);
});

test('distance cursor follows road corners and maps travel time reversibly across dwell gaps', () => {
  const model = createHistoryModel(samples);
  const atCorner = model.atTime(model.timeAtCursor(distanceMeters(a, corner)));
  near(atCorner.longitude, corner.longitude);
  near(atCorner.latitude, corner.latitude);
  const onSecondLeg = model.atTime(model.timeAtCursor(firstLength + secondLength / 2));
  near(onSecondLeg.longitude, .02); near(onSecondLeg.latitude, .015);
  near(onSecondLeg.timestamp, 30.5 * HOUR);
  for (const time of [8.1, 8.5, 8.9, 30.1, 30.5, 30.9].map(hours => hours * HOUR)) {
    near(model.timeAtCursor(model.cursorAtTime(time)), time);
  }
  const halfway = model.atTime(model.timeAtCursor(firstLength / 2));
  model.timeAtCursor(firstLength + secondLength);
  assert.deepEqual(model.atTime(model.timeAtCursor(firstLength / 2)), halfway, 'reverse seeking uses the same cached road path');
});

test('empty and stationary histories have finite seek cursors without inventing motion', () => {
  const empty = createHistoryModel([]);
  assert.equal(empty.cursorAtTime(null), 0);
  assert.equal(empty.timeAtCursor(0), null);
  const still = createHistoryModel([{ ...a, timestamp: 0, mode: 'stay' }, { ...a, timestamp: 10 * HOUR, mode: 'stay' }]);
  assert.equal(still.cursorAtTime(5 * HOUR), 0);
  assert.equal(still.cursorAtTime(null), 0);
  assert.equal(still.timeAtCursor(0), 10 * HOUR);
  assert.equal(still.atTime(5 * HOUR).timestamp, 5 * HOUR);
  near(still.atTime(5 * HOUR).longitude, a.longitude);
  near(still.atTime(5 * HOUR).latitude, a.latitude);
});
