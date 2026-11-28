// Rebuild source-sized geographic building meshes as portable binary glTF.
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { Box3, Vector3 } from 'three';
import { PLACES } from '../src/places.js';
import { createBuildingModel, parseModelFont, disposeBuilding } from '../src/building-models.js';
import { createFootprintModel } from '../src/building-footprint-model.js';
import { placementFor } from '../src/building-placement.js';

// GLTFExporter uses FileReader for its binary buffer, even without any textures.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) { blob.arrayBuffer().then(result => { this.result = result; this.onloadend?.(); }); }
};
const font = parseModelFont(JSON.parse(await readFile(new URL('../assets/models/helvetiker_bold.typeface.json', import.meta.url))));
const output = new URL('../assets/models/', import.meta.url);
await mkdir(output, { recursive: true });
const footprints=JSON.parse(await readFile(new URL('../assets/models/footprints.geojson',import.meta.url)));
const manifest = { version: 'map-footprints-v3', format: 'glb', units: 'metres', models: {}, unmatched: footprints.missing };
for (const place of PLACES) {
  const source=footprints.features.find(feature=>feature.properties.placeId===place.id);
  if(!source){
    await rm(new URL(`${place.id}.glb`,output),{force:true});
    console.log(`${place.id}: no verified map footprint; original map retained`);continue;
  }
  const placement=placementFor(place,source);
  const detail=place.category==='monument'?createBuildingModel(place,{font}):null;
  const model = createFootprintModel(source,placement,place,{font,detail});
  if(detail)disposeBuilding(detail);
  const buffer = await new GLTFExporter().parseAsync(model, { binary: true, onlyVisible: true });
  await writeFile(new URL(`${place.id}.glb`, output), new Uint8Array(buffer));
  const bounds = new Box3().setFromObject(model).getSize(new Vector3());
  let triangles = 0;
  model.traverse(object => { if (object.isMesh) triangles += (object.geometry.index?.count || object.geometry.attributes.position.count) / 3; });
  manifest.models[place.id] = {
    path: `assets/models/${place.id}.glb`, bytes: buffer.byteLength, triangles,
    size: bounds.toArray().map(value => Number(value.toFixed(3))),
    source: source.properties.sourceTile,
    sourceFeatureId: source.properties.sourceFeatureId,
    origin: placement.center, height:placement.height,parts:source.properties.parts.length,
    exactFootprint:true,exactSourceHeight:true,
    fidelity: 'Footprint and part heights match the map source. Facade fenestration is a photo-informed approximation, not a survey or photogrammetry.',
    reference: place.renderSource?.startsWith('assets/') ? place.renderSource : null,
  };
  console.log(`${place.id}: ${(buffer.byteLength / 1024).toFixed(0)} KB, ${triangles} triangles`);
  disposeBuilding(model);
}
await writeFile(new URL('manifest.json', output), `${JSON.stringify(manifest, null, 2)}\n`);
