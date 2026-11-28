import test from 'node:test';
import assert from 'node:assert/strict';
import { groupMemoryPoints, splitDistance, splitZoom } from '../src/memory-stacks.js';

const scaled = (points, factor) => points.map(point => ({ x: point.x * factor, y: point.y * factor }));

test('split distance is the longest link that keeps a stack connected', () => {
  assert.equal(splitDistance([{ x: 0, y: 0 }]), 0);
  // Chain 0 —10— 1 —40— 2: the stack holds together until the 40px link breaks.
  assert.equal(splitDistance([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 50, y: 0 }]), 40);
});

test('zooming to the split zoom always breaks a stack into at least two groups', () => {
  for (const points of [
    [{ x: 0, y: 0 }, { x: 3, y: 1 }],
    [{ x: 0, y: 0 }, { x: 20, y: 5 }, { x: 25, y: 30 }, { x: 60, y: 10 }],
    [{ x: 0, y: 0 }, { x: .4, y: .2 }, { x: 9, y: 9 }],
  ]) {
    assert.equal(groupMemoryPoints(points).length, 1, 'starts as one stack');
    const zoom = splitZoom(points, 10);
    const after = scaled(points, 2 ** (zoom - 10));
    assert.ok(groupMemoryPoints(after).length >= 2, `splits at zoom ${zoom.toFixed(2)}`);
    // Without the margin, it would still be (just) touching: one tap is enough, not two.
    const before = scaled(points, 2 ** (zoom - 10 - .25));
    assert.equal(groupMemoryPoints(before).length, 1, 'and not much sooner, so it doesn\'t overshoot');
  }
});

test('co-located memories cannot be split by zooming', () => {
  assert.equal(splitZoom([{ x: 5, y: 5 }, { x: 5, y: 5 }], 12), Infinity);
});
