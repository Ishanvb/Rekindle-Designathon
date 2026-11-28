import test from 'node:test';
import assert from 'node:assert/strict';
import { seededRandom, globeRadiusPixels, apparentGlobeRadius, spaceOpacity, createStarCatalog, projectStar, createStarProjector, skyMotionSpeed, skyBlurForSpeed, createSky } from '../src/sky.js';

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
  assert.ok(spaceOpacity(2.5) > 0 && spaceOpacity(2.5) < 1);
});

test('perspective shrinks the visible outline slightly, less as the camera gets relatively further away', () => {
  const near = apparentGlobeRadius(192, 36.87, 844) / 192;
  assert.ok(near > 0.85 && near < 0.9, String(near)); // matches the measured on-screen globe at zoom 1.15
  assert.ok(apparentGlobeRadius(20, 36.87, 844) / 20 > 0.98);
});


test('celestial stars retain fixed positions and orbit continuously across the dateline', () => {
  const stars = createStarCatalog(25), again = createStarCatalog(25);
  assert.deepEqual(stars, again);
  for (const star of stars) assert.ok(Math.abs(Math.hypot(...star.vector) - 1) < 1e-10);
  const camera = { longitude: 179.9, latitude: 0, width: 390, height: 844 };
  const before = projectStar([1, 0, 0], camera);
  const after = projectStar([1, 0, 0], { ...camera, longitude: -179.9 });
  assert.ok(Math.abs(before.x - after.x) < 5, 'dateline wrap cannot jump the background');
  const equivalent = projectStar([1, 0, 0], { ...camera, longitude: 539.9 });
  assert.ok(Math.abs(before.x - equivalent.x) < 1e-8);
  assert.equal(projectStar([-1, 0, 0], camera), null, 'stars behind the observer stay hidden');
});

test('sky blur responds only to fast movement and uses shortest angular distance', () => {
  const previous = { longitude: 179, latitude: 0, zoom: 1, bearing: 359 };
  const current = { longitude: -179, latitude: 0, zoom: 1, bearing: 1 };
  const speed = skyMotionSpeed(previous, current, .1);
  assert.ok(speed < 25, 'wrapping longitude and bearing is a small coherent movement');
  assert.equal(skyBlurForSpeed(speed), 0);
  assert.equal(skyBlurForSpeed(0), 0);
  assert.ok(skyBlurForSpeed(100) > 0);
  assert.equal(skyBlurForSpeed(10000), 1.25);
});

function skyHarness(reduce = false) {
  const handlers = new Map(), frames = new Map(); let frameId = 0, longitude = 0, removed = false;
  let draws = 0, spritePaints = 0;
  const context = { setTransform() {}, clearRect() {}, drawImage() { draws++; },
    createRadialGradient: () => ({ addColorStop() {} }), fillRect() { spritePaints++; },
    set filter(_) { throw new Error('Per-star canvas filters are forbidden during camera motion'); },
    set shadowBlur(_) { throw new Error('Per-star shadow passes are forbidden during camera motion'); } };
  const element = name => ({ name, style: { setProperty() {} }, classList: { toggle() {} }, dataset: {},
    setAttribute() {}, append() {}, remove() { removed = true; }, getContext: () => context });
  const map = { getCenter: () => ({ lng: longitude, lat: 0 }), getZoom: () => 1, getPitch: () => 0,
    getBearing: () => 0, getVerticalFieldOfView: () => 36.87, getContainer: () => ({ clientWidth: 390, clientHeight: 844 }),
    on: (key, value) => handlers.set(key, value), off: key => handlers.delete(key) };
  const original = globalThis.document; globalThis.document = { createElement: element };
  let sky;
  try { sky = createSky({ querySelector: () => ({ before() {} }) }, map, { now: () => 0, reducedMotion: () => reduce,
    requestFrame: callback => { frames.set(++frameId, callback); return frameId; }, cancelFrame: id => frames.delete(id) }); }
  finally { globalThis.document = original; }
  return { sky, frames, handlers, draws: () => draws, spritePaints: () => spritePaints, removed: () => removed,
    move: value => { longitude = value; handlers.get('move')?.(); },
    step: time => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback(time)); } };
}

test('sky motion blur settles finitely, never starts idle animation, and disposes listeners', () => {
  const h = skyHarness();
  assert.equal(h.frames.size, 0);
  assert.equal(h.spritePaints(), 4, 'soft cores are rasterized once into four small sprites');
  assert.ok(h.draws() > 0, 'visible stars use sprite draws');
  h.move(25); h.step(16);
  assert.ok(Number(h.sky.element.dataset.motionBlur) > 0);
  let ticks = 1;
  while (h.frames.size && ticks < 40) h.step(++ticks * 16);
  assert.equal(h.frames.size, 0);
  assert.equal(Number(h.sky.element.dataset.motionBlur), 0);
  assert.equal(h.spritePaints(), 4, 'camera and blur frames never rebuild sprites');
  h.move(50); assert.equal(h.frames.size, 1);
  h.sky.destroy(); assert.equal(h.frames.size, 0); assert.equal(h.handlers.size, 0); assert.equal(h.removed(), true);
});

test('reduced motion keeps orbital positions but skips all motion blur settling', () => {
  const h = skyHarness(true);
  h.move(80); h.step(16);
  assert.equal(Number(h.sky.element.dataset.motionBlur), 0);
  assert.equal(h.frames.size, 0);
  h.sky.destroy();
});


test('star projection follows SDK padding and resize instead of a fixed viewport midpoint', () => {
  const vector = [-1, 0, 0];
  const camera = { longitude: 0, latitude: 0, width: 390, height: 844 };
  assert.deepEqual(projectStar(vector, camera), { x: 195, y: 422 });
  const padding = { top: 400, bottom: 0, left: 30, right: 10 };
  assert.deepEqual(projectStar(vector, { ...camera, padding }), { x: 205, y: 622 });
  assert.deepEqual(projectStar(vector, { ...camera, width: 844, height: 390, padding }), { x: 432, y: 390 });
  const catalog = createStarCatalog(50), project = createStarProjector({ ...camera, padding });
  for (const star of catalog) assert.deepEqual(project(star.vector), projectStar(star.vector, { ...camera, padding }));
});

test('orbital camera projection handles bearing and pitch without inventing an independent globe ring', () => {
  const camera = { longitude: 0, latitude: 0, width: 390, height: 844 };
  const point = projectStar([-1, .03, .02], camera);
  const turned = projectStar([-1, .03, .02], { ...camera, bearing: 90 });
  assert.ok(Math.abs((point.x - 195) - (turned.y - 422)) < 1e-8);
  assert.ok(Math.abs((point.y - 422) + (turned.x - 195)) < 1e-8);
  assert.ok(projectStar([-1, 0, 0], { ...camera, pitch: 5 }).y > 422);
});
