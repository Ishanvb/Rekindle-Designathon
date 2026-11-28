import test from 'node:test';
import assert from 'node:assert/strict';
import { subsolarPoint, lightPositionFor, nightFeatures } from '../src/sun.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

test('subsolar point matches known solstice/equinox positions', () => {
  // June solstice 2026 ~08:24 UTC: sun over the Tropic of Cancer.
  near(subsolarPoint(new Date('2026-06-21T08:24:00Z')).latitude, 23.44, 0.1);
  // December solstice: Tropic of Capricorn.
  near(subsolarPoint(new Date('2026-12-21T20:50:00Z')).latitude, -23.44, 0.1);
  // Around 12:00 UTC the sun is near the Greenwich meridian (± equation of time).
  near(subsolarPoint(new Date('2026-11-28T12:00:00Z')).longitude, 0, 4);
  // 17:35 UTC on demo day: overhead the Pacific off South America, roughly 87°W, 21°S.
  const demo = subsolarPoint(new Date('2026-11-28T17:35:00Z'));
  near(demo.longitude, -86.9, 0.5);
  near(demo.latitude, -21.4, 0.3);
});

test('light position is a valid MapLibre [radial, azimuthal, polar] triple', () => {
  const position = lightPositionFor({ latitude: 10, longitude: -40 });
  assert.equal(position.length, 3);
  assert.ok(position.every(Number.isFinite));
  assert.ok(position[2] >= 0 && position[2] <= 180);
});

test('night hemisphere excludes the subsolar point and covers the antipode side', () => {
  const sun = { latitude: -21, longitude: -87 };
  const [terminator] = nightFeatures(sun).features;
  const ring = terminator.geometry.coordinates[0];
  assert.deepEqual(ring[0], ring.at(-1));
  // Night is on the north-pole side when the sun is south of the equator.
  assert.equal(ring.at(-2)[1], 89.9);
  // On the sun's meridian only the polar night (north of ~69°N) is dark;
  // on the opposite meridian night reaches down to ~69°S.
  near(ring.find(([lng]) => Math.abs(lng - -87) < 1.5)[1], 69, 1.5);
  near(ring.find(([lng]) => Math.abs(lng - 93) < 1.5)[1], -69, 1.5);
});

test('street-zoom light follows the local sun but keeps roofs lit from above', async () => {
  const { localLightPositionFor } = await import('../src/sun.js');
  const sun = subsolarPoint(new Date('2026-11-28T17:35:00Z')); // ~12:35 in Toronto
  const [, azimuth, polar] = localLightPositionFor(sun, { latitude: 43.65, longitude: -79.38 });
  near(azimuth, 180, 25);           // midday sun is in the southern sky
  assert.ok(polar <= 35);           // clamped near overhead (real zenith angle ~65°)
  // Afternoon to the east of the sun → light from the west-southwest.
  const [, pmAzimuth] = localLightPositionFor(sun, { latitude: 41.39, longitude: 2.17 });
  assert.ok(pmAzimuth > 180 && pmAzimuth < 300);
  const raw = localLightPositionFor(sun, { latitude: 43.65, longitude: -79.38 }, { maxPolar: 180 });
  near(raw[2], 65, 3);
});
