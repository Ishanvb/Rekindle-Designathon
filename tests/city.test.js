import test from 'node:test';
import assert from 'node:assert/strict';
import { toMercator, fromMercator, hash2, buildingWindows, facadeKind, installCityDetails, FLOOR_M, BAY_M } from '../src/city.js';

test('street geometry retains stable geographic conversion and facade seeds', () => {
  assert.equal(hash2(3, 4, 1), hash2(3, 4, 1));
  const [lng, lat] = fromMercator(toMercator([-79.4, 43.65]));
  assert.ok(Math.abs(lng + 79.4) < 1e-9 && Math.abs(lat - 43.65) < 1e-9);
});

test('city details install only static layers and do not repaint or regenerate while idle', t => {
  const sources = new Map();
  const layers = new Map([['building', { id: 'building', type: 'fill' }]]);
  const events = new Map();
  const queries = [];
  let updates = 0;
  let repaints = 0;
  const timers = t.mock.method(globalThis, 'setInterval', () => { throw new Error('City details must not start an animation timer'); });
  const map = {
    getSource: id => sources.get(id),
    addSource(id, source) { sources.set(id, { ...source, setData() { updates++; } }); },
    removeSource: id => sources.delete(id),
    getLayer: id => layers.get(id),
    addLayer: layer => layers.set(layer.id, layer),
    removeLayer: id => layers.delete(id),
    getStyle: () => ({ layers: [...layers.values()] }),
    isStyleLoaded: () => true,
    getZoom: () => 16,
    getCenter: () => ({ lng: 0, lat: 0 }),
    getContainer: () => ({ clientHeight: 844 }),
    getLight: () => ({ position: [1, 210, 30] }),
    querySourceFeatures(_source, { sourceLayer }) { queries.push(sourceLayer); return []; },
    triggerRepaint() { repaints++; },
    on: (event, listener) => events.set(event, listener),
    off: event => events.delete(event),
  };
  const stop = installCityDetails(map);
  assert.deepEqual([...sources.keys()], ['street']);
  assert.ok(layers.has('lampposts') && layers.has('crosswalks') && layers.has('building-windows'));
  assert.ok([...layers.values()].every(layer => layer.type !== 'custom'));
  assert.deepEqual(queries, ['transportation', 'building']);
  assert.equal(updates, 1);
  events.get('idle')();
  events.get('idle')();
  assert.equal(updates, 1, 'an unchanged map does not upload new geometry');
  assert.equal(queries.length, 2, 'idle does not query parks, vegetation or unchanged geometry');
  assert.equal(repaints, 0);
  assert.equal(timers.mock.callCount(), 0);
  stop();
  assert.deepEqual([...layers.keys()], ['building']);
  assert.equal(sources.size, 0);
  assert.equal(events.size, 0);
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
