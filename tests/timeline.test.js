import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeline, memoriesOnDay, nearestTimelineStop, nearestDateStop, timelineDateLabel, timelineScrubState, DAY_SPACING } from '../src/timeline-model.js';

const memory = (id, experienceDate) => ({ id, experienceDate, addedAt: '2026-11-28T12:00:00Z' });

test('timeline uses unique sorted experience days and keeps All at the right endpoint', () => {
  const model = buildTimeline([memory('a', '2026-09-10'), memory('b', '2026-08-31'), memory('c', '2026-09-10'), memory('d', '2026-09-01')]);
  assert.deepEqual(model.stops.map(stop => [stop.date, stop.count]), [['2026-08-31', 1], ['2026-09-01', 1], ['2026-09-10', 2], [null, 4]]);
  assert.equal(model.stops[1].x - model.stops[0].x, DAY_SPACING);
  assert.equal(model.width, model.stops.at(-1).x);
  assert.ok(model.stops.at(-1).x > model.stops.at(-2).x);
});

test('exact-day filtering never accumulates earlier memories or uses addedAt', () => {
  const records = [memory('a', '2026-08-31'), memory('b', '2026-09-01'), memory('c', '2026-09-01'), memory('undated')];
  assert.deepEqual(memoriesOnDay(records, '2026-09-01').map(item => item.id), ['b', 'c']);
  assert.deepEqual(memoriesOnDay(records, '2026-11-28'), []);
  assert.deepEqual(memoriesOnDay(records, null), records);
  assert.notEqual(memoriesOnDay(records, null), records);
});

test('calendar gaps retain accurate elapsed days across leap days, DST and years', () => {
  const leap = buildTimeline([memory('a', '2024-02-28'), memory('b', '2024-03-01')]);
  assert.equal(leap.gaps[0].days, 1);
  const dst = buildTimeline([memory('a', '2026-03-07'), memory('b', '2026-03-10')]);
  assert.equal(dst.gaps[0].days, 2);
  const years = buildTimeline([memory('a', '2000-01-01'), memory('b', '2026-11-28')]);
  assert.ok(years.gaps[0].days > 9_000);
  assert.equal(years.gaps[0].width, 90);
  assert.ok(years.width < 200, 'long empty ranges remain compact');
});

test('gaps are visual only: the scrubber snaps to actual days, not empty stops', () => {
  const { stops, gaps } = buildTimeline([memory('a', '2026-08-01'), memory('b', '2026-10-01')]);
  assert.equal(stops.length, 3);
  assert.equal(gaps.length, 1);
  assert.equal(nearestTimelineStop(stops, -1000), 0);
  assert.equal(nearestTimelineStop(stops, 1000), 2);
  assert.equal(nearestTimelineStop(stops, stops[1].x - 1), 1);
  assert.equal(nearestDateStop(stops, '2026-09-29'), 1);
  assert.equal(nearestDateStop(stops, '2026-08-03'), 0);
});

test('undated and invalid records remain in All without inventing timeline dates', () => {
  const { stops, gaps } = buildTimeline([memory('a'), memory('b', '2026-02-30'), memory('c', null)]);
  assert.deepEqual(stops, [{ date: null, count: 3, x: 0 }]);
  assert.deepEqual(gaps, []);
  assert.deepEqual(buildTimeline([]).stops, [{ date: null, count: 0, x: 0 }]);
});

test('labels distinguish Today, other years and All', () => {
  assert.equal(timelineDateLabel(null, '2026-11-28'), 'All');
  assert.equal(timelineDateLabel('2026-11-28', '2026-11-28'), 'Today');
  assert.match(timelineDateLabel('2026-08-01', '2026-11-28'), /Aug/);
  assert.doesNotMatch(timelineDateLabel('2026-08-01', '2026-11-28'), /2026/);
  assert.match(timelineDateLabel('2025-08-01', '2026-11-28'), /2025/);
});

test('continuous scrub time interpolates through compressed gaps and restores live time at All', () => {
  const model = buildTimeline([memory('a', '2026-08-01'), memory('b', '2026-10-01')]);
  const startTime = Date.parse('2026-08-01T12:00:00Z');
  const endTime = Date.parse('2026-10-01T12:00:00Z');
  const todayTime = Date.parse('2026-11-28T12:00:00Z');
  assert.deepEqual(timelineScrubState(model, -20, '2026-11-28'), { date: startTime, phase: -2 });
  assert.deepEqual(timelineScrubState(model, (model.stops[0].x + model.stops[1].x) / 2, '2026-11-28'), {
    date: (startTime + endTime) / 2, phase: -1.5,
  });
  const halfwayToAll = timelineScrubState(model, (model.stops[1].x + model.stops[2].x) / 2, '2026-11-28');
  assert.equal(halfwayToAll.date, (endTime + todayTime) / 2);
  assert.ok(Math.abs(halfwayToAll.phase + .5) < 1e-10);
  assert.deepEqual(timelineScrubState(model, model.width, '2026-11-28'), { date: null, phase: 0 });
  assert.deepEqual(timelineScrubState(buildTimeline([]), 0, '2026-11-28'), { date: null, phase: 0 });
});
