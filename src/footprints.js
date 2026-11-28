// Visited buildings: the plain grey 3D box under each visited place is removed
// so its miniature stands in its place (DECISIONS, "Visited buildings replace
// their box"). Also measures each footprint so markers can size the miniature
// to the real building at street zoom.

export const HIDE_RADIUS_M = 3;     // building polygons within this distance of a place lose their box
export const DEFAULT_FOOTPRINT_M = 24;
const EARTH_CIRCUMFERENCE_M = 40075016.686;
const LAYERS = ['buildings-3d'];

/** Metres per CSS pixel for MapLibre's 512 px tiles at a zoom and latitude. */
export function metresPerPixel(zoom, latitude) {
  return EARTH_CIRCUMFERENCE_M * Math.cos(latitude * Math.PI / 180) / (512 * 2 ** zoom);
}

/**
 * Filter that hides buildings touching a visited place and, when zoomed out,
 * the neighbours its enlarged model displaces (radius per integer zoom).
 */
export function visitedFootprintFilter(baseFilter, places, radiusAt = () => HIDE_RADIUS_M) {
  const points = { type: 'MultiPoint', coordinates: places.map(p => [p.longitude, p.latitude]) };
  const keep = r => (baseFilter ? ['all', baseFilter, ['>', ['distance', points], r]] : ['>', ['distance', points], r]);
  const stops = [];
  for (let z = 14; z <= 19; z++) stops.push(z, keep(Math.round(Math.max(HIDE_RADIUS_M, radiusAt(z)))));
  return ['step', ['zoom'], keep(Math.round(Math.max(HIDE_RADIUS_M, radiusAt(13)))), ...stops];
}

/** Longest horizontal extent, in metres, of a polygon ring set in lng/lat. */
export function footprintExtent(rings, latitude) {
  const kx = 111320 * Math.cos(latitude * Math.PI / 180);
  const ky = 110540;
  const xs = [], ys = [];
  for (const ring of rings) for (const [lng, lat] of ring) { xs.push(lng * kx); ys.push(lat * ky); }
  if (!xs.length) return 0;
  return Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / Math.SQRT2;
}

function pointInRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Installs the filter (re-applied when the style reloads) and returns
 * `footprintMetres(place)`, which reports the measured footprint once tiles
 * around the place have loaded, or DEFAULT_FOOTPRINT_M until then.
 */
export function installVisitedFootprints(map, places, radiusAt) {
  const apply = () => {
    const styleLayers = map.getStyle().layers;
    for (const id of LAYERS) {
      if (!map.getLayer(id)) continue;
      const baseFilter = styleLayers.find(layer => layer.id === id)?.filter ?? null;
      if (JSON.stringify(baseFilter).includes('"distance"')) continue; // already applied
      map.setFilter(id, visitedFootprintFilter(baseFilter, places, radiusAt));
    }
  };
  if (map.isStyleLoaded()) apply();
  map.on('style.load', apply);

  const measured = new Map();
  const measure = place => {
    if (map.getZoom() < 14) return;
    const features = map.querySourceFeatures('openmaptiles', { sourceLayer: 'building' });
    const point = [place.longitude, place.latitude];
    for (const feature of features) {
      const polygons = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates]
        : feature.geometry.type === 'MultiPolygon' ? feature.geometry.coordinates : [];
      const hit = polygons.find(rings => pointInRing(point, rings[0]));
      if (hit) { measured.set(place.id, footprintExtent(hit, place.latitude)); return; }
    }
  };
  const onIdle = () => { for (const place of places) if (!measured.has(place.id)) measure(place); };
  map.on('idle', onIdle);

  return {
    footprintMetres: place => measured.get(place.id) || DEFAULT_FOOTPRINT_M,
    destroy() { map.off('style.load', apply); map.off('idle', onIdle); },
  };
}
