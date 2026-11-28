import test from 'node:test';
import assert from 'node:assert/strict';
import { createFlightTrail } from '../src/flight-trail.js';

function harness() {
  const container = { dataset: {}, clientWidth: 390 };
  const layers = [{ id: 'roads', type: 'line' }, { id: 'buildings', type: 'fill-extrusion' }, { id: 'labels', type: 'symbol' }];
  const handlers = new Map(), enabled = new Set(['STENCIL_TEST']), uniforms = new Map(), draws = [], sources = [];
  let repaints = 0, buffers = 0, deletedBuffers = 0;
  const gl = {
    drawingBufferWidth: 780, drawingBufferHeight: 1688,
    ...Object.fromEntries(['DEPTH_TEST', 'STENCIL_TEST', 'CULL_FACE', 'BLEND', 'LEQUAL', 'ONE', 'ONE_MINUS_SRC_ALPHA',
      'VERTEX_SHADER', 'FRAGMENT_SHADER', 'COMPILE_STATUS', 'LINK_STATUS', 'ARRAY_BUFFER', 'FLOAT', 'DYNAMIC_DRAW', 'TRIANGLES'].map(key => [key, key])),
    enable: key => enabled.add(key), disable: key => enabled.delete(key), depthFunc() {}, depthMask() {}, blendFunc() {},
    createBuffer: () => ({ id: ++buffers }), deleteBuffer: () => deletedBuffers++,
    bindBuffer() {}, enableVertexAttribArray() {}, vertexAttribPointer() {}, bufferData() {},
    createShader: type => ({ type }), shaderSource: (shader, source) => { sources.push({ type: shader.type, source }); },
    compileShader() {}, getShaderParameter: () => true, createProgram: () => ({}), attachShader() {}, linkProgram() {},
    deleteShader() {}, getProgramParameter: () => true, deleteProgram() {}, useProgram() {},
    getAttribLocation: (_, name) => name, getUniformLocation: (_, name) => name,
    uniformMatrix4fv() {}, uniform4fv() {}, uniform2fv() {}, uniform2f() {},
    uniform1f: (key, value) => uniforms.set(key, value), uniform1i: (key, value) => uniforms.set(key, value),
    uniform3fv: (key, value) => uniforms.set(key, [...value]),
    drawArrays: (mode, first, count) => draws.push({ mode, first, count, depth: enabled.has('DEPTH_TEST'),
      stencil: enabled.has('STENCIL_TEST'), point: uniforms.get('u_point'), overlay: uniforms.get('u_overlay'),
      alpha: uniforms.get('u_alpha'), lift: uniforms.get('u_lift'), color: uniforms.get('u_color') }),
  };
  const map = {
    getContainer: () => container, getCenter: () => ({ lng: 0, lat: 0 }), getZoom: () => 4,
    getStyle: () => ({ layers }), getLayer: id => layers.find(layer => layer.id === id),
    addLayer(layer, before) { const index = layers.findIndex(item => item.id === before); layers.splice(index < 0 ? layers.length : index, 0, layer); layer.onAdd?.(map, gl); },
    moveLayer(id, before) {
      const [layer] = layers.splice(layers.findIndex(item => item.id === id), 1);
      const index = layers.findIndex(item => item.id === before); layers.splice(index < 0 ? layers.length : index, 0, layer);
      handlers.get('styledata')?.();
    },
    removeLayer(id) { const [layer] = layers.splice(layers.findIndex(item => item.id === id), 1); layer.onRemove?.(map, gl); },
    on: (type, listener) => handlers.set(type, listener), off: (type, listener) => { if (handlers.get(type) === listener) handlers.delete(type); },
    triggerRepaint: () => repaints++,
  };
  const trail = createFlightTrail(map);
  trail.install('labels');
  return { trail, map, container, draws, sources, handlers, layers,
    repaints: () => repaints, deletedBuffers: () => deletedBuffers,
    render() {
      map.getLayer('personal-travel-trail').render(gl, {
        shaderData: { variantName: 'globe', vertexShaderPrelude: '', define: '' },
        getProjectionData: () => ({ fallbackMatrix: [], mainMatrix: [], tileMercatorCoords: [], clippingPlane: [],
          tileOrigin: [], tileOriginPosition: [], projectionTransition: 1 }),
      });
    },
  };
}

const position = { longitude: .01, latitude: 0, altitude: 1000, mode: 'flight', historical: true, timestamp: 1000 };
const route = { features: [
  { properties: { mode: 'walk' }, geometry: { coordinates: [[-.02, 0], [-.01, 0]] } },
  { properties: { mode: 'flight' }, geometry: { coordinates: [[0, 0, 0], [.01, 0, 1000]] } },
] };

test('blue ribbons draw above map depth while shadows remain dark and depth-tested', () => {
  const h = harness();
  try {
    h.trail.setFrame(route, position); h.render();
    const shadows = h.draws.filter(draw => !draw.point && draw.lift === 0);
    assert.equal(shadows.length, 2);
    assert.ok(shadows.every(draw => draw.depth && draw.overlay === 0 && Math.max(...draw.color) < .02));
    const blue = h.draws.filter(draw => !draw.point && draw.lift > 0);
    assert.equal(blue.length, 4);
    assert.ok(blue.every(draw => !draw.depth && draw.overlay === 1), 'road/building depth cannot cut blue ribbons');
    assert.ok(h.draws.every(draw => !draw.stencil), 'inherited road tile masks cannot clip the trail');
    assert.equal(h.draws.at(-1).point, 1);
    assert.equal(h.draws.at(-1).depth, false);
    const vertex = h.sources.find(shader => shader.type === 'VERTEX_SHADER').source;
    assert.match(vertex, /u_overlay \? projectTileWithElevation\(p\.xy, altitude\)/,
      'overlay retains the SDK horizon-clipped projection instead of relying on scene depth');
  } finally { h.trail.destroy(); }
});

test('drain opacity fades ribbons and shadow without fading the blue point or starting a loop', () => {
  const h = harness();
  try {
    for (const opacity of [.4, 0, 2, NaN]) {
      h.draws.length = 0;
      const expected = opacity === 2 || Number.isNaN(opacity) ? 1 : opacity;
      h.trail.setFrame(route, position, { opacity }); h.render();
      assert.equal(h.container.dataset.trailOpacity, expected.toFixed(4));
      assert.equal(h.draws[0].alpha, .18 * expected);
      assert.equal(h.draws[3].alpha, .96 * expected);
      assert.equal(h.draws.at(-1).alpha, 1);
      assert.equal(h.container.dataset.trailDotRender, 'true');
    }
    const repaints = h.repaints(); h.render(); h.render();
    assert.equal(h.repaints(), repaints, 'rendering itself never requests another frame');
  } finally { h.trail.destroy(); }
  assert.equal(h.handlers.size, 0); assert.equal(h.deletedBuffers(), 3);
});

test('late building layers remain below the trail while labels remain above it', () => {
  const h = harness();
  try {
    h.map.addLayer({ id: 'late-building-models', type: 'custom' }, 'labels');
    h.handlers.get('styledata')();
    const ids = h.layers.map(layer => layer.id);
    assert.ok(ids.indexOf('late-building-models') < ids.indexOf('personal-travel-trail'));
    assert.equal(ids.indexOf('personal-travel-trail') + 1, ids.indexOf('labels'));
    h.handlers.get('styledata')();
    assert.deepEqual(h.layers.map(layer => layer.id), ids, 'already-correct order produces no move cycle');
  } finally { h.trail.destroy(); }
});
