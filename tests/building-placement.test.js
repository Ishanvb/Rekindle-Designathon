import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3,Vector3 } from 'three';
import { PLACES } from '../src/places.js';
import { placementFor,mercator,metreScale,nightAmount,buildingCamera } from '../src/building-placement.js';
import { createFootprintModel } from '../src/building-footprint-model.js';
import { disposeBuilding } from '../src/building-models.js';
import { polygons,polygonKey,splitBuildingFeature } from '../src/building-context.js';

test('map geometry keeps source coordinates, holes, metres and individual part heights',async()=>{
  const cache=JSON.parse(await readFile(new URL('../assets/models/footprints.geojson',import.meta.url)));
  for(const feature of cache.features){
    const place=PLACES.find(p=>p.id===feature.properties.placeId),p=placementFor(place,feature),origin=mercator(p.center),scale=metreScale(p.center[1]);
    assert.ok(p.measured,place.id);
    const sourceParts=feature.properties.parts;
    const scene=createFootprintModel(feature,p,place);
    const bounds=new Box3().setFromObject(scene);
    assert.ok(Math.abs(bounds.max.y-Math.max(...sourceParts.map(part=>part.properties.render_height||8)))<.001,place.id+' source part height');
    const points=sourceParts.flatMap(part=>polygons(part.geometry).flatMap(rings=>rings.flat())).map(point=>{
      const xy=mercator(point);return [(xy[0]-origin[0])/scale,(xy[1]-origin[1])/scale];
    });
    // A few centimetres of glass/trim relief is allowed; no enlarged ground mass.
    assert.ok(bounds.max.x-bounds.min.x<=Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0]))+.22,place.id+' footprint X');
    assert.ok(bounds.max.z-bounds.min.z<=Math.max(...points.map(p=>p[1]))-Math.min(...points.map(p=>p[1]))+.22,place.id+' footprint Z');
    scene.traverse(mesh=>{if(mesh.isMesh)for(const attribute of Object.values(mesh.geometry.attributes))assert.ok([...attribute.array].every(Number.isFinite));});
    disposeBuilding(scene);
  }
});

test('a grouped tile loses only its replaced component, preserving unrelated buildings and holes',()=>{
  const a=[[[0,0],[1,0],[1,1],[0,1],[0,0]]],b=[[[2,0],[3,0],[3,1],[2,1],[2,0]],[[2.2,.2],[2.2,.4],[2.4,.4],[2.4,.2],[2.2,.2]]];
  const feature={type:'Feature',id:123,properties:{render_height:12},geometry:{type:'MultiPolygon',coordinates:[a,b]}};
  const result=splitBuildingFeature(feature,new Set([polygonKey(a)]));
  assert.equal(result.removed,1);assert.deepEqual(result.feature.geometry,{type:'Polygon',coordinates:b});
  assert.deepEqual(result.feature.properties,feature.properties);
  assert.deepEqual(feature.geometry.coordinates,[a,b],'source data is not mutated');
  assert.equal(splitBuildingFeature(feature,new Set()).removed,0);
  assert.equal(polygonKey(a),polygonKey([a[0].toReversed()]));
});

test('low source heights are retained, and lighting changes emissive windows without resizing buildings',()=>{
  const place=PLACES.find(p=>p.id==='77-mutual-street');
  const d=.00005,x=place.longitude,y=place.latitude;
  const feature={properties:{render_height:5},geometry:{type:'Polygon',coordinates:[[[x-d,y-d],[x+d,y-d],[x+d,y+d],[x-d,y+d],[x-d,y-d]]]}};
  const p=placementFor(place,feature);assert.equal(p.height,5);
  assert.ok(Number.isFinite(buildingCamera(place,p).zoom));
  assert.equal(nightAmount({latitude:0,longitude:0},[0,0],false),0);
  assert.equal(nightAmount({latitude:0,longitude:0},[180,0],false),1);
  assert.ok(nightAmount({latitude:0,longitude:0},[0,0],true)>=.65);
});


test('overzoom-clipped native polygons match only their own cached source building',async()=>{
  const cache=JSON.parse(await readFile(new URL('../assets/models/footprints.geojson',import.meta.url)));
  const target=cache.features.find(f=>f.properties.placeId==='encants-flea-market');
  // Actual MapLibre 6 overzoom query: clipped edges and 11 cm quantization drift.
  const clipped=[[[2.1867312490940094,41.40166434482745],[2.1867258846759796,41.40021173452064],[2.1861089766025543,41.40066743917171],[2.1861089766025543,41.40147120183829],[2.186189442873001,41.40152954717678],[2.1863584220409393,41.401662332924246],[2.1867312490940094,41.40166434482745]]];
  const neighbor=[[[2.1876150369644165,41.40088372171792],[2.187797427177429,41.4009078648412],[2.187851071357727,41.400678504807814],[2.187663316726685,41.40065436159932],[2.1876150369644165,41.40088372171792]]];
  const properties=Object.assign(Object.create(null),{render_height:5});
  const feature={type:'Feature',id:29125280,properties,geometry:{type:'MultiPolygon',coordinates:[clipped,neighbor]}};
  const keys=new Set([polygonKey(target.geometry.coordinates)]);
  const result=splitBuildingFeature(feature,keys,[target]);
  assert.equal(result.removed,1);
  assert.deepEqual(result.feature.geometry,{type:'Polygon',coordinates:neighbor});
  assert.equal(Object.getPrototypeOf(result.feature.properties),Object.prototype,'worker serialization requires ordinary properties');
  assert.equal(splitBuildingFeature({...feature,id:123},keys,[target]).removed,0,'same source identity required for clipped matches');
});
