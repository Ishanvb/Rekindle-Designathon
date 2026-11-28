import test from 'node:test';
import assert from 'node:assert/strict';
import { createNightMesh, createNightSurface, createCityLights, globeNormal, createGlobeNight } from '../src/globe-night.js';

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


test('indexed night surface preserves every triangle while reducing vertex data by over80%', () => {
  const original = createNightMesh(), indexed = createNightSurface();
  assert.equal(indexed.indices.length * STRIDE, original.length);
  assert.ok(indexed.vertices.length < original.length * .2);
  assert.ok(indexed.vertices.byteLength + indexed.indices.byteLength < original.byteLength * .25);
  for (let index = 0; index < indexed.indices.length; index++) {
    const source = indexed.indices[index] * STRIDE;
    for (let field = 0; field < STRIDE; field++) assert.equal(indexed.vertices[source + field], original[index * STRIDE + field]);
  }
});

test('identical sun orientations do not request redundant redraws', () => {
  let repaints = 0;
  const map = { getZoom: () => 1, triggerRepaint: () => repaints++, getLayer: () => null };
  const night = createGlobeNight(map);
  night.setSun({ longitude: 70, latitude: -20 });
  for (let index = 0; index < 40; index++) night.setSun({ longitude: 430, latitude: -20 });
  assert.equal(repaints, 1);
  night.destroy();
});

test('night renderer uploads its indexed surface once, preserves native VAOs, and clears tile stencil masks', () => {
  const layers = new Map(), enabled = new Set(['STENCIL_TEST']), draws = [];
  const nativeVAO = {}, vaos = [], uploads = [];
  let deleted = 0;
  const gl = {
    ...Object.fromEntries(['VERTEX_ARRAY_BINDING', 'ARRAY_BUFFER', 'ELEMENT_ARRAY_BUFFER', 'STATIC_DRAW', 'FLOAT',
      'VERTEX_SHADER', 'FRAGMENT_SHADER', 'COMPILE_STATUS', 'LINK_STATUS', 'DEPTH_TEST', 'STENCIL_TEST', 'BLEND',
      'ONE', 'ONE_MINUS_SRC_ALPHA', 'CULL_FACE', 'BACK', 'CCW', 'TRIANGLES', 'POINTS', 'UNSIGNED_SHORT', 'UNSIGNED_INT'].map(key => [key, key])),
    drawingBufferWidth: 780, drawingBufferHeight: 1688,
    getParameter: () => nativeVAO, bindVertexArray: value => vaos.push(value),
    createBuffer: () => ({}), bindBuffer() {}, bufferData: (target, data) => uploads.push({ target, bytes: data.byteLength }),
    deleteBuffer: () => deleted++, createShader: () => ({}), shaderSource() {}, compileShader() {},
    getShaderParameter: () => true, createProgram: () => ({}), attachShader() {}, linkProgram() {}, deleteShader() {},
    getProgramParameter: () => true, deleteProgram() {}, getAttribLocation: (_, name) => name,
    getUniformLocation: (_, name) => name, useProgram() {}, uniformMatrix4fv() {}, uniform4fv() {}, uniform2fv() {},
    uniform3fv() {}, uniform1f() {}, uniform1i() {}, enableVertexAttribArray() {}, vertexAttribPointer() {},
    enable: key => enabled.add(key), disable: key => enabled.delete(key), depthMask() {}, blendFunc() {}, cullFace() {}, frontFace() {},
    drawElements: (mode, count, type) => draws.push({ mode, count, type, stencil: enabled.has('STENCIL_TEST') }),
    drawArrays: (mode, first, count) => draws.push({ mode, count, stencil: enabled.has('STENCIL_TEST') }),
  };
  const map = { getZoom: () => 1, getCenter: () => ({ lng: 0, lat: 0 }), getPitch: () => 0,
    getContainer: () => ({ clientWidth: 390, clientHeight: 844 }), getLayer: id => layers.get(id),
    addLayer(layer) { layers.set(layer.id, layer); layer.onAdd(map, gl); },
    removeLayer(id) { layers.get(id).onRemove(map, gl); layers.delete(id); }, triggerRepaint() {} };
  const night = createGlobeNight(map);
  night.install();
  assert.deepEqual(vaos, [null, nativeVAO]);
  assert.equal(uploads.length, 3);
  const args = { shaderData: { variantName: 'globe', vertexShaderPrelude: '', define: '' },
    getProjectionData: () => ({ fallbackMatrix: [], mainMatrix: [], tileMercatorCoords: [], clippingPlane: [],
      tileOrigin: [], tileOriginPosition: [], projectionTransition: 1 }) };
  for (let index = 0; index < 20; index++) {
    night.setSun({ longitude: index * 5, latitude: 20 });
    layers.get('globe-night-lighting').render(gl, args);
  }
  assert.equal(uploads.length, 3, 'solar animation uploads uniforms only');
  assert.ok(draws.every(draw => !draw.stencil));
  assert.ok(draws.some(draw => draw.mode === 'TRIANGLES' && draw.type === 'UNSIGNED_SHORT'));
  night.destroy(); assert.equal(deleted, 3);
});
