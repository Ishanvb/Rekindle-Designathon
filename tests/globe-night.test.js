import test from 'node:test';
import assert from 'node:assert/strict';
import { createNightMesh, createCityLights, globeNormal, createGlobeNight } from '../src/globe-night.js';

const STRIDE = 7;

test('night mesh closes the dateline and uses exact finite globe pole vertices', () => {
  const mesh = createNightMesh(10);
  assert.equal(mesh.length % (3 * STRIDE), 0);
  const west = new Map(), east = new Map();
  let northPole = 0, southPole = 0;
  for (let index = 0; index < mesh.length; index += STRIDE) {
    const [x, y, nx, ny, nz] = mesh.slice(index, index + 5);
    assert.ok([x, y, nx, ny, nz].every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-6);
    assert.ok(x >= 0 && x <= 8192);
    if (y === -32768) { northPole++; assert.equal(nz, 1); }
    if (y === 32767) { southPole++; assert.equal(nz, -1); }
    if (x === 0) west.set(y, [nx, ny, nz]);
    if (x === 8192) east.set(y, [nx, ny, nz]);
  }
  assert.ok(northPole > 0 && southPole > 0);
  for (const [y, normal] of west) {
    if (y === -32768 || y === 32767) continue; // Pole fans share one geographic point regardless of tile X.
    assert.ok(east.has(y));
    normal.forEach((value, index) => assert.ok(Math.abs(value - east.get(y)[index]) < 1e-6));
  }
});

test('sun normals provide continuous same-longitude noon and opposite-longitude midnight', () => {
  const a = globeNormal(179.999, 20), b = globeNormal(-180.001, 20);
  for (let index = 0; index < 3; index++) assert.ok(Math.abs(a[index] - b[index]) < 1e-10);
  const day = globeNormal(0, 0), night = globeNormal(180, 0);
  assert.equal(day.reduce((sum, value, index) => sum + value * day[index], 0), 1);
  assert.equal(day.reduce((sum, value, index) => sum + value * night[index], 0), -1);
});

test('city lights remain small and population-scaled rather than identical markers', () => {
  const lights = createCityLights([
    { longitude: -79.4, latitude: 43.7, population: 100_000 },
    { longitude: 77.2, latitude: 28.6, population: 20_000_000 },
    { longitude: 500, latitude: 0, population: 1_000_000 },
  ]);
  assert.equal(lights.length, 2 * STRIDE);
  assert.ok(lights[5] >= 2 && lights[5] < lights[STRIDE + 5]);
  assert.ok(lights[STRIDE + 5] <= 6.5);
  assert.ok(lights[6] < lights[STRIDE + 6]);
  assert.ok([...createCityLights()].every(Number.isFinite));
});

test('night layer stores sunlight before install, installs once and never owns idle animation', () => {
  const layers = new Map(); let repaints = 0;
  const map = { getZoom: () => 1, getLayer: id => layers.get(id), addLayer: layer => layers.set(layer.id, layer),
    removeLayer: id => layers.delete(id), triggerRepaint: () => repaints++ };
  const night = createGlobeNight(map);
  night.setSun({ longitude: 70, latitude: -20 });
  assert.equal(repaints, 1); assert.equal(layers.size, 0);
  night.install('labels'); night.install('labels'); assert.equal(layers.size, 1);
  night.destroy(); assert.equal(layers.size, 0);
  night.setSun({ longitude: 0, latitude: 0 }); night.install(); assert.equal(repaints, 1); assert.equal(layers.size, 0);
});
