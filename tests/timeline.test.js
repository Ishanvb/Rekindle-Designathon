import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeline, memoriesOnDay, nearestTimelineStop, nearestDateStop, timelineDateLabel, timelineScrubState, DAY_SPACING } from '../src/timeline-model.js';

const memory = (id, experienceDate) => ({ id, experienceDate, addedAt: '2026-11-28T12:00:00Z' });

test('timeline includes every day between memory extents and keeps All at the right endpoint', () => {
  const model = buildTimeline([memory('a', '2026-09-10'), memory('b', '2026-08-31'), memory('c', '2026-09-10'), memory('d', '2026-09-01')]);
  assert.equal(model.stops.length, 12);
  assert.equal(model.stops[0].date, '2026-08-31');
  assert.equal(model.stops[1].date, '2026-09-01');
  assert.equal(model.stops[2].date, '2026-09-02');
  assert.equal(model.stops[2].count, 0);
  assert.equal(model.stops.at(-2).date, '2026-09-10');
  assert.equal(model.stops.at(-2).count, 2);
  assert.deepEqual(model.stops.at(-1), { date: null, count: 4, x: model.width });
  assert.ok(model.stops.slice(1, -1).every((stop, index) => stop.x - model.stops[index].x === DAY_SPACING));
  assert.equal(model.width, model.stops.at(-1).x);
  assert.ok(model.stops.at(-1).x > model.stops.at(-2).x);
});

test('location history range includes empty days and expands to include memory extents', () => {
  const range = { startDate: '2026-08-01', endDate: '2026-08-31' };
  const empty = buildTimeline([], range);
  assert.equal(empty.stops.length, 32);
  assert.equal(empty.stops[0].date, range.startDate);
  assert.equal(empty.stops.at(-2).date, range.endDate);
  assert.ok(empty.stops.every(stop => stop.count === 0));
  const extended = buildTimeline([memory('before', '2026-07-31'), memory('after', '2026-09-01')], range);
  assert.equal(extended.stops[0].date, '2026-07-31');
  assert.equal(extended.stops.at(-2).date, '2026-09-01');
});

test('exact-day filtering never accumulates earlier memories or uses addedAt', () => {
  const records = [memory('a', '2026-08-31'), memory('b', '2026-09-01'), memory('c', '2026-09-01'), memory('undated')];
  assert.deepEqual(memoriesOnDay(records, '2026-09-01').map(item => item.id), ['b', 'c']);
  assert.deepEqual(memoriesOnDay(records, '2026-11-28'), []);
  assert.deepEqual(memoriesOnDay(records, null), records);
  assert.notEqual(memoriesOnDay(records, null), records);
});

test('daily spacing stays constant across leap days, DST and year boundaries', () => {
  const leap = buildTimeline([memory('a', '2024-02-28'), memory('b', '2024-03-01')]);
  assert.deepEqual(leap.stops.map(stop => stop.date), ['2024-02-28', '2024-02-29', '2024-03-01', null]);
  const dst = buildTimeline([memory('a', '2026-03-07'), memory('b', '2026-03-10')]);
  assert.deepEqual(dst.stops.slice(0, -1).map(stop => stop.x), [0, 22, 44, 66]);
  const year = buildTimeline([], { startDate: '2025-12-31', endDate: '2026-01-02' });
  assert.deepEqual(year.stops.map(stop => stop.date), ['2025-12-31', '2026-01-01', '2026-01-02', null]);
  assert.equal(dst.stops.find(stop => stop.date === '2026-03-09').weekStart, true);
});

test('scrubbing and date jumps select empty calendar days directly', () => {
  const { stops } = buildTimeline([memory('a', '2026-08-01'), memory('b', '2026-10-01')]);
  assert.equal(stops.length, 63);
  assert.equal(nearestTimelineStop(stops, -1000), 0);
  assert.equal(nearestTimelineStop(stops, 100000), 62);
  assert.equal(nearestTimelineStop(stops, stops[1].x - 1), 1);
  assert.equal(nearestDateStop(stops, '2026-09-29'), 59);
  assert.equal(nearestDateStop(stops, '2026-08-03'), 2);
  assert.equal(stops[59].count, 0);
});

test('undated and invalid records remain in All without inventing timeline dates', () => {
  const { stops } = buildTimeline([memory('a'), memory('b', '2026-02-30'), memory('c', null)]);
  assert.deepEqual(stops, [{ date: null, count: 3, x: 0 }]);
  assert.deepEqual(buildTimeline([]).stops, [{ date: null, count: 0, x: 0 }]);
});

test('invalid or reversed history bounds are rejected before constructing the calendar', () => {
  assert.throws(() => buildTimeline([], { startDate: '2026-02-30', endDate: '2026-03-01' }), TypeError);
  assert.throws(() => buildTimeline([], { startDate: '2026-03-01' }), TypeError);
  assert.throws(() => buildTimeline([], { startDate: '0000-01-01', endDate: '9999-01-01' }), TypeError);
  assert.throws(() => buildTimeline([], { startDate: '2026-03-01', endDate: '2026-02-01' }), RangeError);
});

test('labels distinguish Today, other years and All', () => {
  assert.equal(timelineDateLabel(null, '2026-11-28'), 'All');
  assert.equal(timelineDateLabel('2026-11-28', '2026-11-28'), 'Today');
  assert.match(timelineDateLabel('2026-08-01', '2026-11-28'), /Aug/);
  assert.doesNotMatch(timelineDateLabel('2026-08-01', '2026-11-28'), /2026/);
  assert.match(timelineDateLabel('2025-08-01', '2026-11-28'), /2025/);
});

test('continuous scrub time traverses memory-free days and restores live time at All', () => {
  const model = buildTimeline([], { startDate: '2026-08-01', endDate: '2026-08-03' });
  const startTime = Date.parse('2026-08-01T12:00:00Z');
  const nextTime = Date.parse('2026-08-02T12:00:00Z');
  const endTime = Date.parse('2026-08-03T12:00:00Z');
  const todayTime = Date.parse('2026-11-28T12:00:00Z');
  assert.deepEqual(timelineScrubState(model, -20, '2026-11-28'), { date: startTime, phase: -3 });
  assert.deepEqual(timelineScrubState(model, (model.stops[0].x + model.stops[1].x) / 2, '2026-11-28'), {
    date: (startTime + nextTime) / 2, phase: -2.5,
  });
  const halfwayToAll = timelineScrubState(model, (model.stops.at(-2).x + model.width) / 2, '2026-11-28');
  assert.equal(halfwayToAll.date, (endTime + todayTime) / 2);
  assert.ok(Math.abs(halfwayToAll.phase + .5) < 1e-10);
  assert.deepEqual(timelineScrubState(model, model.width, '2026-11-28'), { date: null, phase: 0 });
  assert.deepEqual(timelineScrubState(buildTimeline([]), 0, '2026-11-28'), { date: null, phase: 0 });
});
