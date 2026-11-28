// Geographic placement and material lighting, independent of WebGL or DOM.
const CIRCUMFERENCE = 40075016.686;
const RAD = Math.PI / 180;
export const BUILDING_MIN_ZOOM = 14;
export const BUILDING_PROFILES = Object.freeze({
  'pho-tien-thanh': { width: 8, depth: 21, height: 10, bearing: 8 },
  'biidaasige-park': { width: 30, depth: 26, height: 17, bearing: -16, park: true },
  'basecamp-bloor-west': { width: 16, depth: 40, height: 13, bearing: 1 },
  'glen-baillie': { width: 10, depth: 17, height: 9, bearing: 0 },
  '77-mutual-street': { width: 27, depth: 25, height: 160, bearing: 17 },
  'stc-waterloo': { width: 68, depth: 42, height: 24, bearing: -28 },
  'kinton-ramen-waterloo': { width: 11, depth: 24, height: 10, bearing: 30 },
  'princess-cinemas': { width: 15, depth: 31, height: 11, bearing: 30 },
  'sagrada-familia': { width: 84, depth: 110, height: 172, bearing: -42, landmark: true },
  'nevermind-pub': { width: 9, depth: 21, height: 17, bearing: 4 },
  'encants-flea-market': { width: 88, depth: 95, height: 24, bearing: -44, landmark: true },
  'quadriga-aurora': { width: 46, depth: 33, height: 23, bearing: -40, park: true },
  'dlf-emporio': { width: 105, depth: 85, height: 26, bearing: 9 },
  'palm-green': { width: 65, depth: 45, height: 13, bearing: 6 },
  'gola-sizzlers': { width: 12, depth: 25, height: 13, bearing: 0 },
});

export function mercator([longitude, latitude]) {
  const lat = Math.max(-85.051129, Math.min(85.051129, latitude));
  return [(longitude + 180) / 360, (1 - Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2)) / Math.PI) / 2];
}
export function geographic([x, y]) { return [x * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / RAD]; }
export function metreScale(latitude) { return 1 / (CIRCUMFERENCE * Math.cos(latitude * RAD)); }
export function ringContains(ring, [x, y]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export function featureContains(geometry, point) {
  const polygons = geometry?.type === 'Polygon' ? [geometry.coordinates] : geometry?.type === 'MultiPolygon' ? geometry.coordinates : [];
  return polygons.some(([outer, ...holes]) => ringContains(outer, point) && !holes.some(hole => ringContains(hole, point)));
}

/** Derive an oriented footprint from live OSM source geometry, not a screen-space icon. */
export function placementFor(place, feature = null) {
  const profile = BUILDING_PROFILES[place.id];
  if (!profile) return null;
  const fallback = { ...profile, center: [place.longitude, place.latitude], hidePoint: null, feature: null, measured: false };
  if (!feature) return fallback;
  if (Array.isArray(feature.properties?.anchor)) fallback.center=feature.properties.anchor;
  const polygons = feature.geometry?.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry?.type === 'MultiPolygon' ? feature.geometry.coordinates : [];
  const rings = polygons.find(rings => ringContains(rings[0], fallback.center));
  if (!rings) return fallback;
  const origin = mercator(fallback.center), scale = metreScale(place.latitude);
  const points = rings[0].map(point => { const p = mercator(point); return [(p[0] - origin[0]) / scale, (p[1] - origin[1]) / scale]; });
  let best = null;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i][0] - points[i-1][0], dy = points[i][1] - points[i-1][1];
    if (Math.hypot(dx, dy) < 1) continue;
    const angle = Math.atan2(dy, dx), c = Math.cos(angle), s = Math.sin(angle);
    const rotated = points.map(([x,y]) => [x*c+y*s,-x*s+y*c]);
    const xs=rotated.map(p=>p[0]), ys=rotated.map(p=>p[1]);
    const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    const area=(maxX-minX)*(maxY-minY);
    if (!best || area < best.area) best={angle,c,s,minX,maxX,minY,maxY,area};
  }
  if (!best) return fallback;
  let width=best.maxX-best.minX,depth=best.maxY-best.minY;
  if (width < 3 || depth < 3 || width > 220 || depth > 220) return fallback;
  const cx=(best.minX+best.maxX)/2,cy=(best.minY+best.maxY)/2;
  const center=geographic([origin[0]+(cx*best.c-cy*best.s)*scale,origin[1]+(cx*best.s+cy*best.c)*scale]);
  // Pick the equivalent rectangle orientation that respects the model's frontage.
  let angle=best.angle;
  if (Math.abs(Math.log(width/depth/(profile.width/profile.depth))) > Math.abs(Math.log(depth/width/(profile.width/profile.depth)))) { [width,depth]=[depth,width]; angle+=Math.PI/2; }
  const sourceHeight=Number(feature.properties?.render_height ?? feature.properties?.height);
  // Identical to the map's extrusion expression: absent heights use 8 m.
  // Never enlarge a model to an art-directed or landmark-specific height.
  const height=Number.isFinite(sourceHeight)&&sourceHeight>0?sourceHeight:8;
  return { ...fallback, center, width, depth, height, bearing: -angle/RAD, measured: true, hidePoint: fallback.center, feature };
}

export function buildingCamera(place, placement = placementFor(place)) {
  const span=Math.max(placement.width,placement.depth*.8,placement.height*.9);
  const zoom=Math.max(15.4,Math.min(19.3,Math.log2(CIRCUMFERENCE*Math.cos(place.latitude*RAD)/(512*(span/180)))));
  return { center: placement.center, zoom, pitch: 58, bearing: placement.bearing - 24, padding:{top:100,bottom:170,left:45,right:45} };
}

export function nightAmount(sun, center, darkMap=true) {
  if (!sun || !Number.isFinite(sun.latitude) || !Number.isFinite(sun.longitude)) return darkMap ? .8 : 0;
  const latitude=center[1]*RAD, declination=sun.latitude*RAD, angle=(center[0]-sun.longitude)*RAD;
  const elevation=Math.sin(latitude)*Math.sin(declination)+Math.cos(latitude)*Math.cos(declination)*Math.cos(angle);
  const t=Math.max(0,Math.min(1,(.18-elevation)/.36));
  return Math.max(darkMap ? .65 : 0,t*t*(3-2*t));
}
