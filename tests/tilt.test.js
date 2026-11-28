import test from 'node:test';
import assert from 'node:assert/strict';
import { viewForZoom } from '../src/tilt.js';
import { pitchForZoom, bearingForZoom, cameraOptions, ISO_PITCH, ISO_BEARING, ISO_ZOOM, TILT_START_ZOOM } from '../src/camera.js';

test('pitch is top-down on the globe and rises gradually to isometric', () => {
  assert.equal(pitchForZoom(1), 0);
  assert.equal(pitchForZoom(TILT_START_ZOOM), 0);
  assert.equal(pitchForZoom(ISO_ZOOM), ISO_PITCH);
  assert.equal(pitchForZoom(20), ISO_PITCH);
  let previous = 0;
  for (let zoom = TILT_START_ZOOM; zoom <= ISO_ZOOM; zoom += .25) {
    const pitch = pitchForZoom(zoom);
    assert.ok(pitch >= previous && pitch - previous < 2.5, `no jump at zoom ${zoom}`);
    previous = pitch;
  }
});

test('zooming back out always restores bird\'s-eye', () => {
  assert.equal(viewForZoom({ zoom: 6, fromZoom: 18, bearing: 45 }).pitch, 0);
  assert.equal(viewForZoom({ zoom: 6, fromZoom: 18, bearing: 45 }).bearing, 0);
});

test('a hand-set rotation is kept at street zoom but the globe is always north-up', () => {
  assert.equal(viewForZoom({ zoom: 18, fromZoom: 18, bearing: ISO_BEARING + 30 }).bearing, ISO_BEARING + 30);
  assert.equal(viewForZoom({ zoom: 6, fromZoom: 18, bearing: ISO_BEARING + 30 }).bearing, 0);
  assert.equal(viewForZoom({ zoom: 3, fromZoom: 3, bearing: 25 }).bearing, 0);   // stray globe rotation is undone
  assert.equal(bearingForZoom(10), 0);
});

test('programmatic camera moves land on the same curve', () => {
  const street = cameraOptions({ longitude: 2.17, latitude: 41.4, zoom: ISO_ZOOM });
  assert.equal(street.pitch, ISO_PITCH);
  assert.equal(street.bearing, ISO_BEARING);
  assert.equal(cameraOptions({ longitude: 0, latitude: 0, zoom: 2 }).pitch, 0);
});

import { metresPerPixel, footprintExtent, visitedFootprintFilter } from '../src/footprints.js';
import { placeMiniatureSize, miniatureSize } from '../src/markers.js';

test('visited buildings keep the base filter and clear a zoom-dependent radius', () => {
  const base = ['!=', ['get', 'hide_3d'], true];
  const radii = { 13: 280, 14: 140, 15: 70, 16: 40, 17: 20, 18: 3, 19: 3 };
  const filter = visitedFootprintFilter(base, [{ longitude: -79.4, latitude: 43.65 }], z => radii[z]);
  assert.equal(filter[0], 'step');
  assert.deepEqual(filter[2][1], base);                            // below z14
  assert.equal(filter[2][2][2], 280);
  const at = z => filter[filter.indexOf(z) + 1];
  assert.equal(at(14)[2][2], 140);
  assert.equal(at(18)[2][2], 3);                                   // true size: only its own box
});

test('miniature is real-size at street zoom and bigger than life when zoomed out', () => {
  assert.ok(Math.abs(metresPerPixel(0, 0) - 40075016.686 / 512) < 1e-6);
  const square = [[[0, 0], [0.0003, 0], [0.0003, 0.0003], [0, 0.0003], [0, 0]]];
  assert.ok(Math.abs(footprintExtent(square, 0) - 33.4) < 0.5);
  assert.equal(placeMiniatureSize(14, 43.65, 25), miniatureSize(14));          // icon wins zoomed out
  const real = 25 * 1.3 / metresPerPixel(19, 43.65);
  assert.equal(placeMiniatureSize(19, 43.65, 25), Math.round(real));          // real size zoomed in
});
