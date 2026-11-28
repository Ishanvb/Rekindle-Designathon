import test from 'node:test';
import assert from 'node:assert/strict';
import { seededRandom, globeRadiusPixels, apparentGlobeRadius, spaceOpacity } from '../src/sky.js';

test('star field is deterministic and in range', () => {
  const a = seededRandom(1928), b = seededRandom(1928);
  for (let i = 0; i < 50; i++) { const x = a(); assert.equal(x, b()); assert.ok(x >= 0 && x < 1); }
});

test('globe radius follows MapLibre globe scale and grows with zoom and latitude', () => {
  assert.ok(Math.abs(globeRadiusPixels(0, 0) - 512 / (2 * Math.PI)) < 1e-9);
  assert.ok(Math.abs(globeRadiusPixels(1, 0) / globeRadiusPixels(0, 0) - 2) < 1e-9);
  assert.ok(globeRadiusPixels(1, 60) > globeRadiusPixels(1, 0));
  assert.ok(Number.isFinite(globeRadiusPixels(1, 90)));
});

test('space layer is fully visible at world zoom and gone by regional zoom', () => {
  assert.equal(spaceOpacity(1), 1);
  assert.equal(spaceOpacity(6), 0);
  assert.ok(spaceOpacity(4.75) > 0 && spaceOpacity(4.75) < 1);
});

test('perspective shrinks the visible outline slightly, less as the camera gets relatively further away', () => {
  const near = apparentGlobeRadius(192, 36.87, 844) / 192;
  assert.ok(near > 0.85 && near < 0.9, String(near)); // matches the measured on-screen globe at zoom 1.15
  assert.ok(apparentGlobeRadius(20, 36.87, 844) / 20 > 0.98);
});
