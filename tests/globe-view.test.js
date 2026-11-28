import test from 'node:test';
import assert from 'node:assert/strict';
import { globeView, globeViewForMap, projectionCenter, minimumGlobeZoom, installGlobeZoomLimit } from '../src/globe-view.js';

test('night lighting follows visible curvature and cannot shade a regional flat-looking map', () => {
  assert.equal(globeView({ zoom: 1, latitude: 43 }).visibility, 1);
  assert.ok(globeView({ zoom: 2, latitude: 43 }).visibility > 0);
  for (const latitude of [0, 43, 75, 85]) {
    for (const zoom of [4, 5, 7, 12]) assert.equal(globeView({ zoom, latitude }).visibility, 0);
  }
  assert.equal(globeView({ zoom: 1, pitch: 40 }).visibility, 0);
});

test('city lights scale with Earth and brighten from a tiny globe before fading to the regional map', () => {
  const tiny = globeView({ zoom: -1 }), world = globeView({ zoom: 1 }), closer = globeView({ zoom: 2 });
  assert.ok(tiny.cityScale < world.cityScale && world.cityScale < closer.cityScale);
  assert.ok(tiny.cityOpacity < world.cityOpacity && world.cityOpacity < closer.cityOpacity);
  assert.equal(globeView({ zoom: 4 }).cityOpacity, 0);
  assert.equal(globeView({ zoom: -20 }).cityOpacity, 0);
});

test('minimum zoom preserves at least a 76%-wide readable globe at every latitude and viewport', () => {
  for (const [width, height] of [[390, 844], [844, 390], [320, 700]]) {
    let previous = Infinity;
    for (const latitude of [0, 20, 43.65, 60, 75, 85]) {
      const zoom = minimumGlobeZoom({ width, height, latitude });
      const view = globeView({ width, height, latitude, zoom });
      assert.ok(view.apparentRadius * 2 >= Math.min(width, height) * .76 - 1e-6);
      assert.ok(zoom <= previous, 'polar compensation lowers the numeric zoom floor');
      assert.ok(Number.isFinite(zoom)); previous = zoom;
      assert.ok(Math.abs(view.apparentRadius * 2 / Math.min(width, height) - .76) < 1e-8);
    }
  }
});

test('constant apparent Earth size gives matching night and light appearance across latitudes', () => {
  const equator = globeView({ zoom: 1.8, latitude: 0 });
  for (const latitude of [43, 75]) {
    const zoom = 1.8 + Math.log2(Math.cos(latitude * Math.PI / 180));
    const other = globeView({ zoom, latitude });
    for (const field of ['apparentRadius', 'visibility', 'cityScale', 'cityOpacity'])
      assert.ok(Math.abs(equator[field] - other[field]) < 1e-8, field);
  }
});

test('SDK minimum is equatorial because its globe constrain already compensates latitude', () => {
  const handlers = new Map(); let minimum = -2, writes = 0, latitude = 20, width = 390;
  const map = { getCenter: () => ({ lat: latitude }), getMinZoom: () => minimum,
    getContainer: () => ({ clientWidth: width, clientHeight: 844 }), getVerticalFieldOfView: () => 36.87,
    on: (key, callback) => handlers.set(key, callback), off: key => handlers.delete(key),
    setMinZoom(value) { minimum = value; writes++; handlers.get('move')?.(); } };
  const stop = installGlobeZoomLimit(map);
  assert.equal(writes, 1);
  for (const lat of [20, 21.77, 43.65, 75, 85]) {
    latitude = lat; handlers.get('move')();
    assert.equal(writes, 1, 'latitude changes need no SDK mutation or corrective jump');
    // Exact SDK verticalPerspectiveConstrain contract from pinned MapLibre 6.20.
    const constrainedZoom = minimum + Math.log2(Math.cos(latitude * Math.PI / 180));
    const view = globeView({ zoom: constrainedZoom, latitude, width, height: 844 });
    assert.ok(Math.abs(view.apparentRadius * 2 / width - .76) < 1e-8);
    assert.ok(Math.abs(constrainedZoom - minimumGlobeZoom({ latitude, width, height: 844 })) < 1e-10);
  }
  width = 320; handlers.get('resize')(); assert.equal(writes, 2);
  handlers.get('move')(); assert.equal(writes, 2, 'SDK synchronous move events do not recurse');
  stop(); assert.equal(handlers.size, 0);
});


test('globe metrics share the SDK padded vanishing point and disable space for mercator projection', () => {
  let width = 390, height = 844, type = 'globe';
  const padding = { top: 400, bottom: 0, left: 30, right: 10 };
  const map = { getZoom: () => 1, getCenter: () => ({ lng: -79, lat: 43 }), getPitch: () => 0,
    getContainer: () => ({ clientWidth: width, clientHeight: height }), getPadding: () => padding,
    getProjection: () => ({ type }), getVerticalFieldOfView: () => 36.87 };
  assert.deepEqual(globeViewForMap(map).center, { x: 205, y: 622 });
  assert.ok(globeViewForMap(map).visibility > 0);
  width = 844; height = 390;
  assert.deepEqual(globeViewForMap(map).center, { x: 432, y: 390 });
  type = 'mercator';
  assert.equal(globeViewForMap(map).visibility, 0);
  assert.equal(globeViewForMap(map).cityOpacity, 0);
  assert.deepEqual(projectionCenter({ width: 390, height: 844, padding: { top: 3000, right: 3000 } }), { x: 0, y: 844 });
});
