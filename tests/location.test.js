import test from 'node:test';
import assert from 'node:assert/strict';
import { locationStatus, formatUpdated, statusLabel, distanceMeters, formatDistance, initials, LIVE_WINDOW_MS, directionsUrl, prefersAppleMaps, clusterPoints, clusterPreview, locationClusterBounds, locationFanOffsets } from '../src/location-model.js';

const now = Date.UTC(2026, 10, 28, 17, 0);

test('location status separates live, stale and paused sharing', () => {
  assert.equal(locationStatus({ sharing: true, updatedAt: now - 5_000 }, now), 'live');
  assert.equal(locationStatus({ sharing: true, updatedAt: now - LIVE_WINDOW_MS - 1 }, now), 'recent');
  assert.equal(locationStatus({ sharing: false, updatedAt: now }, now), 'paused');
});

test('relative update times read naturally', () => {
  assert.equal(formatUpdated(now - 20_000, now), 'Now');
  assert.equal(formatUpdated(now + 5_000, now), 'Now');
  assert.equal(formatUpdated(now - 4 * 60_000, now), '4 min ago');
  assert.equal(formatUpdated(now - 2 * 3_600_000, now), '2 hr ago');
  assert.equal(formatUpdated(now - 30 * 3_600_000, now), 'Yesterday');
  assert.equal(formatUpdated(now - 3 * 86_400_000, now), '3 days ago');
});

test('status labels match what the marker and sheet show', () => {
  assert.equal(statusLabel({ sharing: true, updatedAt: now }, now), 'Live');
  assert.equal(statusLabel({ sharing: true, updatedAt: now - 12 * 60_000 }, now), 'Updated 12 min ago');
  assert.equal(statusLabel({ sharing: false, updatedAt: now - 86_400_000 }, now), 'Not sharing');
});

test('distances use real geography', () => {
  const union = { longitude: -79.3806, latitude: 43.6453 };
  const highPark = { longitude: -79.4637, latitude: 43.6465 };
  const meters = distanceMeters(union, highPark);
  assert.ok(meters > 6_500 && meters < 6_900, `got ${meters}`);
  assert.equal(distanceMeters(union, union), 0);
  assert.equal(formatDistance(4), '10 m');
  assert.equal(formatDistance(347), '350 m');
  assert.equal(formatDistance(6_700), '6.7 km');
  assert.equal(formatDistance(18_400), '18 km');
});

test('initials come from up to two name parts', () => {
  assert.equal(initials('Maya Chen'), 'MC');
  assert.equal(initials('  sam  '), 'S');
  assert.equal(initials('Ana Lucia Ruiz'), 'AL');
});

test('Map to links point at the exact coordinates in Apple or Google Maps', () => {
  const spot = { latitude: 43.6503, longitude: -79.3596 };
  assert.equal(directionsUrl(spot, true), 'https://maps.apple.com/?daddr=43.650300,-79.359600');
  assert.equal(directionsUrl(spot, false), 'https://www.google.com/maps/dir/?api=1&destination=43.650300%2C-79.359600');
  assert.equal(prefersAppleMaps('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'), true);
  assert.equal(prefersAppleMaps('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32'), false);
  assert.equal(prefersAppleMaps('Mozilla/5.0 (Linux; Android 15)', 'Linux armv8l'), false);
});

test('nearby icons collapse into one cluster; distant ones stay separate', () => {
  const points = [{ id: 'a', x: 100, y: 100 }, { id: 'b', x: 120, y: 110 }, { id: 'c', x: 400, y: 400 }, { id: 'd', x: 130, y: 95 }];
  assert.deepEqual(clusterPoints(points, 46), [['a', 'b', 'd'], ['c']]);
  assert.deepEqual(clusterPoints(points, 10), [['a'], ['b'], ['c'], ['d']]);
  assert.deepEqual(clusterPoints([], 46), []);
});

test('circle clusters use pairs, triangles and squares with a fourth overflow slot', () => {
  assert.deepEqual(clusterPreview(['a']), { visible: ['a'], overflow: [], layout: 'single' });
  assert.deepEqual(clusterPreview(['a', 'b']), { visible: ['a', 'b'], overflow: [], layout: 'pair' });
  const three = ['a', 'b', 'c'];
  assert.deepEqual(clusterPreview(three), { visible: three, overflow: [], layout: 'triangle' });
  assert.deepEqual(clusterPreview(['a', 'b', 'c', 'd']), { visible: ['a', 'b', 'c', 'd'], overflow: [], layout: 'square' });
  assert.deepEqual(clusterPreview(['a', 'b', 'c', 'd', 'e']), { visible: ['a', 'b', 'c'], overflow: ['d', 'e'], layout: 'square' });
  const eight = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  assert.deepEqual(clusterPreview(eight), { visible: ['a', 'b', 'c'], overflow: ['d', 'e', 'f', 'g', 'h'], layout: 'square' });
  assert.deepEqual(clusterPreview([]), { visible: [], overflow: [], layout: 'single' });
  assert.deepEqual(eight, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
});

test('friend cluster framing includes every member, not just the tapped avatar', () => {
  const members = [
    { longitude: -79.4005, latitude: 43.6547 }, { longitude: -79.3596, latitude: 43.6503 },
    { longitude: -79.4637, latitude: 43.6465 }, { longitude: -79.3787, latitude: 43.6205 },
  ];
  const original = structuredClone(members);
  const [[west, south], [east, north]] = locationClusterBounds(members);
  for (const point of members) {
    assert.ok(point.longitude >= west - 1e-10 && point.longitude <= east + 1e-10);
    assert.ok(point.latitude >= south && point.latitude <= north);
  }
  assert.ok(east - west < .11);
  assert.deepEqual(members, original);
});

test('friend cluster bounds use the short date-line interval and ignore unusable coordinates', () => {
  const result = locationClusterBounds([{ longitude: 179, latitude: 20 }, { longitude: -178, latitude: 22 }]);
  assert.deepEqual(result, [[179, 20], [182, 22]]);
  assert.deepEqual(locationClusterBounds([{ longitude: -80, latitude: 43 }, { longitude: NaN, latitude: 99 }]), [[-80, 43], [-80, 43]]);
  assert.equal(locationClusterBounds([]), null);
  assert.equal(locationClusterBounds([{ longitude: 200, latitude: 0 }]), null);
});

test('coincident friends fan into distinct touch targets inside the padded phone viewport', () => {
  for (const count of [2, 3, 4, 5, 8]) {
    const offsets = locationFanOffsets(count);
    assert.equal(offsets.length, count);
    for (let i = 0; i < offsets.length; i++) {
      assert.ok(Math.abs(offsets[i][0]) <= 64);
      assert.ok(Math.abs(offsets[i][1]) <= 66);
      for (let j = i + 1; j < offsets.length; j++) {
        assert.ok(Math.hypot(offsets[i][0] - offsets[j][0], offsets[i][1] - offsets[j][1]) >= 64);
      }
    }
  }
  assert.deepEqual(locationFanOffsets(0), []);
  assert.deepEqual(locationFanOffsets(1), [[0, 0]]);
});
