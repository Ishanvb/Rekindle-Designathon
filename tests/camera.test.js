import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import { cameraOptions, MIN_ZOOM } from '../src/camera.js';

test('camera accepts real intercontinental coordinates and supports a complete globe', () => {
  const toronto = cameraOptions({ longitude: -79.3832, latitude: 43.6532, zoom: 14 });
  const barcelona = cameraOptions({ longitude: 2.1734, latitude: 41.3851, zoom: 14 });
  assert.ok(Math.abs(toronto.center[0] + 79.3832) < 1e-8);
  assert.equal(toronto.center[1], 43.6532);
  assert.ok(Math.abs(barcelona.center[0] - 2.1734) < 1e-8);
  assert.equal(cameraOptions({ longitude: 0, latitude: 0, zoom: 0.7 }).zoom, 0.7);
  assert.equal(cameraOptions({ longitude: 181, latitude: 0 }).center[0], -179);
});

test('camera clamps zoom, respects reduced motion and rejects invalid locations', () => {
  assert.equal(cameraOptions({ longitude: 0, latitude: 0, zoom: 99 }).zoom, 20);
  assert.equal(cameraOptions({ longitude: 0, latitude: 0, zoom: -10 }).zoom, MIN_ZOOM);
  const reduced = cameraOptions({ longitude: 2.17, latitude: 41.38, duration: 2000 }, true);
  assert.equal(reduced.duration, 0);
  assert.equal(reduced.animate, false);
  for (const location of [{ longitude: NaN, latitude: 0 }, { longitude: 0, latitude: 91 }, { longitude: '2', latitude: 41 }, { longitude: 0, latitude: 0, duration: -1 }]) {
    assert.throws(() => cameraOptions(location), TypeError);
  }
});

test('real globe/map style and all shader expressions validate against the SDK spec', async () => {
  const night = JSON.parse(await readFile(new URL('../assets/map-style-night.json', import.meta.url), 'utf8'));
  assert.deepEqual(validateStyleMin(night), []);
  const style = JSON.parse(await readFile(new URL('../assets/map-style.json', import.meta.url), 'utf8'));
  assert.deepEqual(validateStyleMin(style), []);
  assert.equal(style.projection.type, 'globe');
  assert.equal(style.sources.openmaptiles.type, 'vector');
  assert.equal(style.sources['earth-imagery'], undefined);
  assert.equal(style.sources.relief.encoding, 'terrarium');
  assert.ok(style.layers.some(layer => layer.type === 'hillshade'));
  assert.ok(style.layers.some(layer => layer.type === 'color-relief'));
});
