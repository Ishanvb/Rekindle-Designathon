import test from 'node:test';
import assert from 'node:assert/strict';
import { placeTrees, treeFeatures, toMercator, fromMercator, hash2, buildingWindows, facadeKind, TREE_COLOURS, FLOOR_M, BAY_M } from '../src/city.js';
import { canopyBalls, screenLight } from '../src/trees.js';

const road = { points: [[0, -200], [0, 200]], width: 10 };   // a north–south street through the origin (mercator metres)

test('street trees line the sidewalk, never the roadway or a building', () => {
  const building = { rings: [[[8, -50], [30, -50], [30, 50], [8, 50], [8, -50]]], box: [8, -50, 30, 50] };
  const trees = placeTrees({ centre: [0, 0], radius: 150, roads: [road], buildings: [building], parks: [] });
  assert.ok(trees.length > 5);
  for (const t of trees) {
    const edge = Math.abs(t.x) - 5;
    assert.ok(Math.abs(edge - 1.9) < 1e-6, `tree ${t.x} sits mid-sidewalk`);
    assert.ok(!(t.x >= 8 && t.x <= 30 && t.y >= -50 && t.y <= 50), 'not inside a building');
  }
});

test('placement is deterministic, so trees do not jump while panning', () => {
  const a = placeTrees({ centre: [0, 0], radius: 120, roads: [road], buildings: [], parks: [] });
  const b = placeTrees({ centre: [10, 5], radius: 120, roads: [road], buildings: [], parks: [] });
  const key = t => `${t.x.toFixed(3)},${t.y.toFixed(3)}`;
  const inB = new Set(b.map(key));
  assert.ok(a.filter(t => Math.hypot(t.x - 10, t.y - 5) < 100).every(t => inB.has(key(t))));
  assert.equal(hash2(3, 4, 1), hash2(3, 4, 1));
});

test('each tree is a trunk plus 1–4 round canopy balls', () => {
  const { features } = treeFeatures([{ x: 0, y: 0, size: 1, group: 0 }]);
  assert.deepEqual(features.map(f => f.properties.kind), ['trunk']);
  for (let shape = 0; shape < 5; shape++) {
    const balls = canopyBalls([{ x: 0, y: 0, size: 1, tone: 'orange', shape, turn: 0 }], { green: '#6FB35A', orange: '#F0973C' }, 1, () => .5);
    assert.ok(balls.length >= 1 && balls.length <= 4);
    assert.ok(balls.every(b => b.radius > 0 && b.z > 0 && b.aspect <= 1));
  }
  const [lng, lat] = fromMercator(toMercator([-79.4, 43.65]));
  assert.ok(Math.abs(lng + 79.4) < 1e-9 && Math.abs(lat - 43.65) < 1e-9);
});

test('canopy shading follows the map light in screen space', () => {
  const overhead = screenLight([1.15, 0, 0], 0, 0);
  assert.ok(Math.abs(overhead[2] - 1) < 1e-9);                       // straight down the view axis
  const west = screenLight([1.15, 270, 35], 0, 0);
  assert.ok(west[0] < -.5);                                           // light from the west lights the left side
  const turned = screenLight([1.15, 270, 35], 90, 0);                 // map rotated 90°: west is now screen-down
  assert.ok(turned[1] < -.5 && Math.abs(turned[0]) < 1e-9);
});

test('trees are only green or orange', () => {
  assert.deepEqual(Object.keys(TREE_COLOURS).filter(k => k !== 'trunk').sort(), ['green', 'orange']);
});

test('windows are fixed in metres, vary by building and skip visited places', () => {
  // A 20 m × 10 m, three-storey box (mercator metres at the equator, scale 1).
  const rings = [[[.5, .5], [20.5, .5], [20.5, 10.5], [.5, 10.5], [.5, .5]]];
  const seeds = [...Array(60).keys()];
  const kinds = new Set(seeds.map(facadeKind));
  assert.deepEqual([...kinds].sort(), ['grid', 'none', 'shop']);
  const gridSeed = seeds.find(s => facadeKind(s) === 'grid');
  const panes = buildingWindows([{ rings, height: 10, base: 0, seed: gridSeed }], { centre: [0, 0], radius: 100 });
  const floors = Math.floor(10 / FLOOR_M);
  const bays = 2 * Math.floor(20 / BAY_M) + 2 * Math.floor(10 / BAY_M);
  assert.equal(panes.length, floors * bays);                     // no zoom input: count is fixed by the building
  assert.equal(buildingWindows([{ rings, height: 10, base: 0, seed: gridSeed }], { centre: [0, 0], radius: 100, skip: () => true }).length, 0);
});
