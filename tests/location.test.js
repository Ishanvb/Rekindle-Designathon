import test from 'node:test';
import assert from 'node:assert/strict';
import { locationStatus, formatUpdated, statusLabel, distanceMeters, formatDistance, initials, LIVE_WINDOW_MS, directionsUrl, prefersAppleMaps, clusterPoints, clusterPreview } from '../src/location-model.js';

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

test('clusters lay out as a pair, triangle or square, with +N past four', () => {
  assert.deepEqual(clusterPreview(['a', 'b']), { visible: ['a', 'b'], overflow: [], layout: 'pair' });
  assert.deepEqual(clusterPreview(['a', 'b', 'c']), { visible: ['a', 'b', 'c'], overflow: [], layout: 'triangle' });
  assert.deepEqual(clusterPreview(['a', 'b', 'c', 'd']), { visible: ['a', 'b', 'c', 'd'], overflow: [], layout: 'square' });
  const eight = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  // Three faces plus a fourth +5 tile counting everyone not pictured.
  assert.deepEqual(clusterPreview(eight), { visible: ['a', 'b', 'c'], overflow: ['d', 'e', 'f', 'g', 'h'], layout: 'square' });
  assert.deepEqual(clusterPreview([]), { visible: [], overflow: [], layout: 'single' });
  assert.deepEqual(eight, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
});
