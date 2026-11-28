import { featureContains,mercator,metreScale } from './building-placement.js';

// Tile features may group hundreds of unrelated building polygons together.
// Remove only matching polygon components and preserve every other component.
export function polygons(geometry) {
  return geometry?.type==='Polygon'?[geometry.coordinates]:geometry?.type==='MultiPolygon'?geometry.coordinates:[];
}
export function polygonKey(rings) {
  return rings.map(ring=>[...new Set(ring.map(p=>`${p[0].toFixed(7)},${p[1].toFixed(7)}`))].sort().join(';')).sort().join('/');
}
// MapLibre 6 slices overzoomed vector tiles. Those pieces have extra boundary
// vertices and sub-metre quantization differences, so equality alone misses them.
// Match only the same source ID, with every outer vertex inside its cached source
// polygon (30 cm edge tolerance). Never discard a whole grouped MultiPolygon.
function coveredBy(rings,target) {
  const scale=metreScale(rings[0][0][1]);
  const edges=polygons(target.geometry).flatMap(p=>p.flatMap(r=>r.slice(1).map((b,i)=>[mercator(r[i]),mercator(b)])));
  return rings[0].every(point=>{
    if(featureContains(target.geometry,point))return true;
    const p=mercator(point);
    return edges.some(([a,b])=>{
      const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
      return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)/scale<=.3;
    });
  });
}
export function splitBuildingFeature(feature,keys,targets=[]) {
  const candidates=targets.filter(target=>(target.properties?.sourceFeatureId??target.id)===feature.id);
  const all=polygons(feature.geometry),kept=all.filter(rings=>!keys.has(polygonKey(rings))&&!candidates.some(target=>coveredBy(rings,target)));
  return {removed:all.length-kept.length,feature:kept.length?{type:'Feature',properties:{...feature.properties},geometry:kept.length===1?{type:'Polygon',coordinates:kept[0]}:{type:'MultiPolygon',coordinates:kept}}:null};
}
