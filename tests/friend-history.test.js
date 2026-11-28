import test from 'node:test';
import assert from 'node:assert/strict';
import { createFriendHistories, createFriendsHistoryPlayback } from '../src/friend-history.js';
import { createHistoryModel } from '../src/location-history-model.js';
import { distanceMeters, colocatedPeople, separateLocationPoints } from '../src/location-model.js';
import { DEMO_FRIENDS } from '../src/demo-friends.js';
import { timelineMonthTargets, buildTimeline } from '../src/timeline-model.js';

const fixture = createFriendHistories({ startDate: '2026-10-10', endDate: '2026-11-28' });

test('each friend has a coherent daily local history and occasional Toronto days', () => {
  assert.equal(fixture.histories.size, DEMO_FRIENDS.length);
  for (const history of fixture.histories.values()) {
    assert.equal(new Set(history.samples.map(sample => new Date(sample.timestamp).toISOString().slice(0, 10))).size, 50);
    assert.ok(history.samples.some(sample => sample.longitude > -80));
    assert.ok(history.samples.filter(sample => sample.longitude < -80).length > history.samples.length * .8);
    history.samples.forEach((sample, index) => {
      assert.equal(sample.demo, true);
      assert.notEqual(sample.mode, 'flight');
      if (index) assert.ok(sample.timestamp > history.samples[index - 1].timestamp);
      if (sample.mode !== 'stay') {
        assert.ok(sample.route.length > 1);
        const previous = history.samples[index - 1];
        assert.deepEqual(sample.route[0], [previous.longitude, previous.latitude]);
        assert.deepEqual(sample.route.at(-1), [sample.longitude, sample.latitude]);
      }
    });
    assert.match(history.samples.at(-1).placeName, /fictional demo/);
  }
});

test('sample photos belong to the right friend, day and presented location', () => {
  const models = new Map([...fixture.histories].map(([id, history]) => [id, createHistoryModel(history)]));
  for (const memory of fixture.memories) {
    assert.ok(DEMO_FRIENDS.some(friend => friend.id === memory.ownerId));
    assert.equal(memory.scope, 'friends'); assert.equal(memory.provenance, 'demo'); assert.equal(memory.dateSource, 'demo');
    assert.match(memory.src, /^\/assets\/demo\//);
    assert.equal(new Date(memory.demoTimestamp).toISOString().slice(0, 10), memory.experienceDate);
    assert.ok(distanceMeters(models.get(memory.ownerId).atTime(memory.demoTimestamp), memory.location) < 1);
  }
});

test('Friends playback updates every person, settles without idle work, and has no camera API', t => {
  const frames = new Map(), seen = new Map(); let id = 0;
  const oldRequest = globalThis.requestAnimationFrame, oldCancel = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = callback => { frames.set(++id, callback); return id; };
  globalThis.cancelAnimationFrame = id => frames.delete(id);
  const playback = createFriendsHistoryPlayback({ fixture, onPosition: (id, position) => seen.set(id, position) });
  t.after(() => { playback.destroy(); globalThis.requestAnimationFrame = oldRequest; globalThis.cancelAnimationFrame = oldCancel; });
  const start = Date.parse('2026-11-26T09:00:00Z');
  playback.setTime(start); playback.setTime(start + 5 * 3_600_000);
  assert.equal(frames.size, 1, 'one shared RAF for all friends');
  for (let now = 0; now < 4000 && frames.size; now += 16) {
    const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback(now));
  }
  assert.equal(frames.size, 0); assert.equal(seen.size, DEMO_FRIENDS.length);
  for (const position of seen.values()) assert.equal(position.timestamp, start + 5 * 3_600_000);
  playback.setTime(null); assert.equal(frames.size, 0);
  for (const position of seen.values()) assert.equal(position.historical, false);
});

test('month controls preserve the day, clamp short months, and stop at All/history edges', () => {
  const { stops } = buildTimeline([], { startDate: '2024-01-10', endDate: '2024-04-15' });
  assert.deepEqual(timelineMonthTargets(stops, '2024-03-31'), { previous: '2024-02-29', next: '2024-04-15' });
  assert.deepEqual(timelineMonthTargets(stops, '2024-01-10'), { previous: null, next: '2024-02-10' });
  assert.deepEqual(timelineMonthTargets(stops, null), { previous: '2024-03-15', next: null });
});

test('friends group by real proximity, independently of zoom or projected overlap', () => {
  const people = [
    { id: 'a', longitude: -80.54, latitude: 43.47 },
    { id: 'b', longitude: -80.54005, latitude: 43.47 },
    { id: 'c', longitude: -80.535, latitude: 43.47 },
  ];
  assert.deepEqual(colocatedPeople(people), [['a', 'b'], ['c']]);
  const noon = Date.parse('2026-11-27T12:00:00Z');
  const positions = [...fixture.histories.values()].map(history => createHistoryModel(history).atTime(noon));
  assert.equal(new Set(positions.map(position => `${position.longitude}/${position.latitude}`)).size, 3);
});

test('separate nearby avatars keep distinct buttons and preserve their exact anchor offsets', () => {
  const points = [{ id: 'a', x: 100, y: 100 }, { id: 'b', x: 101, y: 102 }, { id: 'c', x: 104, y: 102 }];
  const offsets = separateLocationPoints(points);
  const placed = points.map(point => ({ x: point.x + offsets.get(point.id)[0], y: point.y + offsets.get(point.id)[1] }));
  for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
    assert.ok(Math.hypot(placed[i].x - placed[j].x, placed[i].y - placed[j].y) > 47);
  }
  assert.deepEqual(separateLocationPoints([{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 100, y: 0 }]).get('a'), [0, 0]);
});
