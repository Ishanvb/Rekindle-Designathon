// Cache the SAME OpenMapTiles source used by the map. No geocoded size guesses.
import { readFile,writeFile } from 'node:fs/promises';
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader as Pbf } from 'pbf';
import { PLACES } from '../src/places.js';
import { featureContains,mercator } from '../src/building-placement.js';
const style=JSON.parse(await readFile(new URL('../assets/map-style-night.json',import.meta.url)));
const source=await fetch(style.sources.openmaptiles.url).then(r=>{if(!r.ok)throw new Error(`TileJSON ${r.status}`);return r.json();});
const zoom=Math.min(14,source.maxzoom||14),template=source.tiles[0],cache=new Map();
async function tile(x,y){
  const key=`${zoom}/${x}/${y}`;
  if(!cache.has(key))cache.set(key,(async()=>{
    const url=template.replace('{z}',zoom).replace('{x}',x).replace('{y}',y);
    const response=await fetch(url);if(!response.ok)throw new Error(`Tile ${key}: ${response.status}`);
    const vector=new VectorTile(new Pbf(new Uint8Array(await response.arrayBuffer()))),layer=vector.layers.building,features=[];
    if(layer)for(let i=0;i<layer.length;i++){
      const feature=layer.feature(i),geo=feature.toGeoJSON(x,y,zoom);
      const polygons=geo.geometry.type==='MultiPolygon'?geo.geometry.coordinates:[geo.geometry.coordinates];
      for(const [component,coordinates] of polygons.entries())features.push({...geo,geometry:{type:'Polygon',coordinates},id:feature.id,sourceComponent:component,sourceTile:url});
    }
    return features;
  })());
  return cache.get(key);
}
// Address/name matched OSM geocodes; the registry contains approximate trip points.
const anchors={
 'kinton-ramen-waterloo':[-80.5228737,43.4658743], // building at official address 31 King St N
 'princess-cinemas':[-80.5233766,43.4668757], // Original Princess, 6 Princess St W
 'encants-flea-market':[2.1862283,41.4009503], // OSM marketplace way 239567902
 'quadriga-aurora':[2.1865304,41.390139], // OSM Cascada building way 135115868
 'palm-green':[77.13258427511221,28.817321475564302], // official hotel contact-page map
 'gola-sizzlers':[77.12067,28.64769], // published venue pin at the owner's J-1/164 address
};
const features=[],missing=[];
const area=f=>{
 const polygons=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.type==='MultiPolygon'?f.geometry.coordinates:[];
 return polygons.reduce((sum,rings)=>{
   const [ox,oy]=rings[0][0];
   return sum+Math.abs(rings[0].reduce((a,p,i)=>{const q=rings[0][(i+1)%rings[0].length];return a+(p[0]-ox)*(q[1]-oy)-(p[1]-oy)*(q[0]-ox);},0));
 },0);
};
for(const place of PLACES){
  const anchor=anchors[place.id]||[place.longitude,place.latitude];
  const p=mercator(anchor),x=Math.floor(p[0]*2**zoom),y=Math.floor(p[1]*2**zoom);
  const all=await tile(x,y),found=all.filter(f=>featureContains(f.geometry,anchor));
  // The largest containing outline is the host building, not just the tiny
  // tallest tower under the point. Keep its nested source parts individually.
  const feature=found.sort((a,b)=>area(b)-area(a))[0];
  if(!feature){missing.push(place.id);console.log(`${place.id}: NO containing building footprint (not guessed)`);continue;}
  const parts=all.filter(f=>{
    if(f===feature)return true;
    if(area(f)>area(feature)*1.01)return false;
    const ring=f.geometry.type==='Polygon'?f.geometry.coordinates[0]:f.geometry.type==='MultiPolygon'?f.geometry.coordinates[0][0]:null;
    if(!ring?.length)return false;
    const center=ring.slice(0,-1).reduce((p,q)=>[p[0]+q[0]/(ring.length-1),p[1]+q[1]/(ring.length-1)],[0,0]);
    return featureContains(feature.geometry,center);
  });
  const visible=parts.length>1?parts.filter(f=>!f.properties.hide_3d):parts;
  const height=Math.max(...visible.map(f=>Number(f.properties.render_height)||8));
  features.push({...feature,properties:{...feature.properties,render_height:height,placeId:place.id,anchor,sourceFeatureId:feature.id,sourceTile:feature.sourceTile,
    parts:visible.map(f=>({type:'Feature',id:f.id,geometry:f.geometry,properties:{...f.properties,sourceFeatureId:f.id,sourceComponent:f.sourceComponent}}))}});
  console.log(`${place.id}: source ID ${feature.id}, ${visible.length} source parts, top ${height} m`);
}
const output={type:'FeatureCollection',source:style.sources.openmaptiles.url,retrievedAt:new Date().toISOString(),features,missing};
await writeFile(new URL('../assets/models/footprints.geojson',import.meta.url),JSON.stringify(output,null,2)+'\n');
console.log(`Cached ${features.length}/${PLACES.length}; unmatched: ${missing.join(', ')}`);
