import test from 'node:test';
import assert from 'node:assert/strict';
import { createCameraDiagnostics } from '../src/map-diagnostics.js';

test('camera diagnostics write only changed attributes and toggle the globe class only at its threshold', () => {
  const writes = [], classes = []; let zoom = 2, longitude = 20;
  const container = { clientWidth: 390, clientHeight: 844,
    dataset: new Proxy({}, { set(target, key, value) { writes.push([key, value]); target[key] = value; return true; } }),
    closest: () => ({ classList: { toggle: (key, value) => classes.push([key, value]) } }) };
  const map = { getContainer: () => container, getZoom: () => zoom, getCenter: () => ({ lat: 20, lng: longitude }),
    getPitch: () => 0, getMinZoom: () => 1, getProjection: () => ({ type: 'globe' }) };
  const diagnostics = createCameraDiagnostics(map, container);
  diagnostics.record(); const firstWrites = writes.length;
  for (let i = 0; i < 100; i++) diagnostics.record();
  assert.equal(writes.length, firstWrites); assert.equal(classes.length, 1);
  longitude += .01; diagnostics.record(); assert.equal(writes.length, firstWrites + 1); assert.equal(writes.at(-1)[0], 'longitude');
  zoom = 6; diagnostics.record(); assert.deepEqual(classes, [['globe-view', true], ['globe-view', false]]);
  zoom = 7; diagnostics.record(); assert.equal(classes.length, 2);
  diagnostics.moving(true); const movingWrites = writes.length;
  diagnostics.moving(true); assert.equal(writes.length, movingWrites);
  diagnostics.moving(false); assert.equal(writes.length, movingWrites + 1);
});
