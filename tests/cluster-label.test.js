import test from 'node:test';
import assert from 'node:assert/strict';
import { distanceMiles, distanceText, clusterLabel, clusterFace } from '../src/cluster-label.js';

const you = { self: true, latitude: 43.6479, longitude: -79.3832 };           // Union Station
const maya = { id: 'm', latitude: 43.6547, longitude: -79.4005, live: true };   // Kensington
const jordan = { id: 'j', latitude: 43.6503, longitude: -79.3596 };
const sam = { id: 's', latitude: 43.6505, longitude: -79.4000, photo: 'sam.jpg' };

test('distance reads in miles, "mile" when exactly one, "with you" when close', () => {
  assert.ok(Math.abs(distanceMiles(you, maya) - 0.95) < 0.1);
  assert.equal(distanceText(1.04), '1 mile away');
  assert.equal(distanceText(2.36), '2.4 miles away');
  assert.equal(distanceText(14.6), '15 miles away');
  assert.equal(distanceText(0.05), 'with you');
});

test('cluster label counts friends and measures from you to the group', () => {
  assert.deepEqual(clusterLabel([maya, sam, jordan, { ...maya, id: 'x' }], you).count, '4+ friends');
  assert.match(clusterLabel([maya, sam], you).distance, /^\d+(\.\d)? miles? away$/);
  assert.equal(clusterLabel([maya, you], you).distance, 'with you');
  assert.equal(clusterLabel([maya, you], you).count, '1+ friend');
});

test('the group shows a friend with a photo first', () => {
  assert.equal(clusterFace([maya, sam]).id, 's');
  assert.equal(clusterFace([you, maya]).id, 'm');
});
