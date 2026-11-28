import test from 'node:test';
import assert from 'node:assert/strict';
import { groupMemoryPoints, memoryFanOffsets, facesCamera } from '../src/memory-stacks.js';

test('overlap chains form one stack, distant objects stay individually selectable', () => {
  const points = [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 50, y: 0 }, { id: 'c', x: 100, y: 0 }, { id: 'd', x: 220, y: 0 }];
  assert.deepEqual(groupMemoryPoints(points).map(group => group.map(point => point.id)), [['a', 'b', 'c'], ['d']]);
  assert.equal(groupMemoryPoints(points.map(point => ({ ...point, x: point.x * 3 }))).length, 4);
  assert.deepEqual(groupMemoryPoints([]), []);
});

test('co-located memories fan into separately tappable frames within phone width', () => {
  for (let count = 2; count <= 12; count++) {
    const offsets = memoryFanOffsets(count);
    assert.equal(offsets.length, count);
    assert.ok(offsets.every(([x]) => Math.abs(x) <= 74));
    for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) {
      assert.ok(Math.hypot(offsets[i][0] - offsets[j][0], offsets[i][1] - offsets[j][1]) >= 74);
    }
  }
});

test('opposite hemisphere memories cannot join visible globe stacks', () => {
  assert.equal(facesCamera({ longitude: -79.4, latitude: 43.6 }, { lng: -79.4, lat: 43.6 }), true);
  assert.equal(facesCamera({ longitude: 100.6, latitude: -43.6 }, { lng: -79.4, lat: 43.6 }), false);
  assert.equal(facesCamera({ longitude: -179, latitude: 10 }, { lng: 179, lat: 10 }), true);
});
