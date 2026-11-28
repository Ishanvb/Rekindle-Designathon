import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PLACES } from '../src/places.js';
import { createBuildingModel, disposeBuilding, MODEL_IDS } from '../src/building-models.js';

test('verified map models round-trip as metre-scale volumetric GLBs; unmatched places are explicit', async () => {
  const manifest = JSON.parse(await readFile(new URL('../assets/models/manifest.json', import.meta.url)));
  assert.deepEqual(new Set(MODEL_IDS), new Set(PLACES.map(place => place.id)));
  const exported=PLACES.filter(place=>manifest.models[place.id]);
  assert.deepEqual(new Set([...Object.keys(manifest.models),...manifest.unmatched]),new Set(PLACES.map(p=>p.id)));
  assert.equal(manifest.units,'metres');
  const sizes = new Set();
  for (const place of exported) {
    const entry = manifest.models[place.id];
    const bytes = await readFile(new URL(`../${entry.path}`, import.meta.url));
    assert.equal(bytes.readUInt32LE(0), 0x46546c67, `${place.id}: glTF magic`);
    assert.equal(bytes.readUInt32LE(4), 2, 'glTF version 2');
    assert.equal(bytes.readUInt32LE(8), bytes.length, 'complete binary buffer');
    assert.equal(entry.bytes, bytes.length);
    assert.ok(bytes.length < 1.5 * 1024 * 1024, `${place.id}: lazy-load size budget`);
    const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    const dimensions = new Box3().setFromObject(gltf.scene).getSize(new Vector3());
    assert.ok(entry.exactFootprint&&entry.exactSourceHeight);
    assert.ok(Math.abs(new Box3().setFromObject(gltf.scene).max.y-entry.height)<.002,'top height is the source height, without art scaling');
    for (const [i, size] of dimensions.toArray().entries()) {
      assert.ok(Number.isFinite(size) && size > 1, `${place.id}: truly volumetric geometry`);
      assert.ok(Math.abs(size - entry.size[i]) < .002, `${place.id}: exported bounds`);
    }
    let triangles = 0, meshes = 0, halos = 0, litPanes = 0, darkPanes = 0;
    gltf.scene.traverse(object => {
      if (!object.isMesh) return;
      meshes++;
      assert.ok(!object.material.map, 'model is mesh geometry, not a textured photo plane');
      if(object.material.name.endsWith('-glow')){
        halos++;
        assert.ok(object.material.transparent&&object.material.opacity<.3,'window halos remain translucent');
        assert.equal(object.geometry.getAttribute('uv').count,object.geometry.getAttribute('position').count,'soft falloff coordinates survive GLB export');
      }else if(object.material.name.startsWith('window-'))litPanes++;
      if(object.material.name==='glass')darkPanes++;
      const positions = object.geometry.getAttribute('position');
      assert.ok([...positions.array].every(Number.isFinite), 'all geometry coordinates are finite');
      triangles += (object.geometry.index?.count || positions.count) / 3;
    });
    if(!['encants-flea-market','quadriga-aurora'].includes(place.id))assert.ok(halos&&litPanes&&darkPanes,place.id+': occupied, dark and softly glowing windows');
    assert.equal(triangles, entry.triangles);
    assert.ok(meshes > 2 && meshes <= 24, `${place.id}: merged material draw-call budget`);
    sizes.add(`${entry.size}:${triangles}`);
    disposeBuilding(gltf.scene);
  }
  assert.equal(sizes.size, exported.length, 'each building has its own source geometry and proportions');
});

test('editable architecture remains volumetric without fonts and tall landmarks retain their silhouette', () => {
  const sagrada = createBuildingModel({ id: 'sagrada-familia' });
  const size = new Box3().setFromObject(sagrada).getSize(new Vector3());
  assert.ok(size.y > size.x && size.y > 7);
  disposeBuilding(sagrada);
  assert.throws(() => createBuildingModel({ id: 'unregistered' }), /No building sculpture/);
});

test('every demo place can be selected from a matching real map footprint', async () => {
  const { placeForBuildings, featureContains } = await import('../src/place/place.js');
  for (const place of PLACES) {
    const x = place.longitude, y = place.latitude, d = .000001;
    const geometry = { type: 'Polygon', coordinates: [[[x-d,y-d],[x+d,y-d],[x+d,y+d],[x-d,y+d],[x-d,y-d]]] };
    assert.equal(placeForBuildings([{ geometry }]).id, place.id);
    assert.equal(featureContains(geometry, [x + 1, y]), false);
  }
  assert.equal(placeForBuildings([{ geometry: null }]), null);
});
