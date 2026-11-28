import { createCanopyLayer, canopyBalls } from './trees.js';

// Street-zoom city details (DECISIONS, "Cartoon city at street zoom"): a window
// pattern on the plain building boxes, small low-poly trees along sidewalks
// and in parks, lampposts with sun-cast shadows, and zebra crosswalks. Trees are fill-extrusions so buildings hide them correctly,
// and their round canopies (src/trees.js) sway gently in the shader.

export const TREE_MIN_ZOOM = 15.5;
const ROAD_WIDTH_M = { minor: 7, service: 4.5, secondary: 11, tertiary: 10, primary: 15, trunk: 15, motorway: 18 };
const CELL_M = 12;             // candidate grid, in Web Mercator metres (stable while panning)
const MAX_TREES = 900;
const R = 6378137;

// ---------- deterministic helpers (exported for tests) ----------

/** Stable 0–1 hash of two integers. */
export function hash2(a, b, salt = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(salt + 1, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const toMercator = ([lng, lat]) => [R * lng * Math.PI / 180, R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
export const fromMercator = ([x, y]) => [x / R * 180 / Math.PI, (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * 180 / Math.PI];

function segmentDistance([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const inPolygon = (point, rings) => inRing(point, rings[0]) && !rings.slice(1).some(hole => inRing(point, hole));

/** Polygon list (each a ring array, in mercator metres) with bounding boxes for quick rejection. */
function polygonsOf(features) {
  const out = [];
  for (const { geometry } of features) {
    const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
    for (const rings of polys) {
      const m = rings.map(ring => ring.map(toMercator));
      const xs = m[0].map(p => p[0]), ys = m[0].map(p => p[1]);
      out.push({ rings: m, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
    }
  }
  return out;
}
const hitPolygon = (p, polys) => polys.some(({ rings, box }) => p[0] >= box[0] && p[0] <= box[2] && p[1] >= box[1] && p[1] <= box[3] && inPolygon(p, rings));

/** Spatial index of road centre lines; `nearest(p)` gives the closest road edge, its foot point and direction. */
export function roadIndex(roads, scale = 1) {
  const bucket = 40;
  const grid = new Map();
  for (const road of roads) {
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i];
      const keys = new Set();
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / bucket));
      for (let s = 0; s <= steps; s++) {
        const x = a[0] + (b[0] - a[0]) * s / steps, y = a[1] + (b[1] - a[1]) * s / steps;
        keys.add(`${Math.floor(x / bucket)},${Math.floor(y / bucket)}`);
      }
      for (const key of keys) { if (!grid.has(key)) grid.set(key, []); grid.get(key).push([a, b, road.width]); }
    }
  }
  return {
    nearest(p) {
      let best = Infinity, width = 0, seg = null;
      const gx = Math.floor(p[0] / bucket), gy = Math.floor(p[1] / bucket);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        for (const [a, b, w] of grid.get(`${gx + dx},${gy + dy}`) || []) {
          const d = segmentDistance(p, a, b) - w / 2 * scale;
          if (d < best) { best = d; width = w; seg = [a, b]; }
        }
      }
      if (!seg) return { edge: Infinity, width: 0 };
      const [[ax, ay], [bx, by]] = seg;
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const dir = [(bx - ax) / len, (by - ay) / len];
      const t = Math.max(0, Math.min(len, (p[0] - ax) * dir[0] + (p[1] - ay) * dir[1]));
      const foot = [ax + dir[0] * t, ay + dir[1] * t];
      const away = Math.hypot(p[0] - foot[0], p[1] - foot[1]) || 1;
      return { edge: best, width, foot, dir, normal: [(p[0] - foot[0]) / away, (p[1] - foot[1]) / away] };
    },
  };
}

/**
 * Picks tree positions (mercator metres) around `centre` within `radius`:
 * a few metres off each road edge (street trees), and scattered inside parks,
 * never inside a building. Deterministic for a given area.
 */
export function placeTrees({ centre, radius, roads, buildings, parks, scale = 1, index = roadIndex(roads, scale) }) {
  const nearestRoad = p => index.nearest(p);

  const trees = [];
  const cell = CELL_M;
  const [cx, cy] = centre;
  for (let ix = Math.floor((cx - radius) / cell); ix <= Math.floor((cx + radius) / cell); ix++) {
    for (let iy = Math.floor((cy - radius) / cell); iy <= Math.floor((cy + radius) / cell); iy++) {
      const p = [(ix + .2 + .6 * hash2(ix, iy, 1)) * cell, (iy + .2 + .6 * hash2(ix, iy, 2)) * cell];
      if (Math.hypot(p[0] - cx, p[1] - cy) > radius) continue;
      const near = nearestRoad(p);
      const chance = hash2(ix, iy, 3);
      let spot = null;
      if (near.foot && near.width >= 7 && near.edge < 6 * scale && chance < .75) {
        // Street tree: snapped to the middle of the 3 m sidewalk of a real street (not an alley).
        const out = (near.width / 2 + 1.9) * scale;
        spot = [near.foot[0] + near.normal[0] * out, near.foot[1] + near.normal[1] * out];
        if (trees.some(t => Math.hypot(t.x - spot[0], t.y - spot[1]) < 8 * scale)) spot = null;
      } else if (near.edge > 4 * scale && chance < .4 && hitPolygon(p, parks)) {
        spot = p;                                            // park tree
      }
      if (!spot || hitPolygon(spot, buildings)) continue;
      trees.push({ x: spot[0], y: spot[1], size: .8 + .45 * hash2(ix, iy, 4), group: hash2(ix, iy, 5) < .5 ? 0 : 1,
        tone: hash2(ix, iy, 6) < .35 ? 'orange' : 'green', shape: Math.floor(hash2(ix, iy, 7) * 5), turn: hash2(ix, iy, 8) });
      if (trees.length >= MAX_TREES) return trees;
    }
  }
  return trees;
}

function octagon([x, y], radius) {
  const ring = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i % 8) * Math.PI / 4 + Math.PI / 8;
    ring.push(fromMercator([x + Math.cos(a) * radius, y + Math.sin(a) * radius]));
  }
  return [ring];
}

/** Trunk polygon for each tree (mercator scale applied to radii). */
export function treeFeatures(trees, scale = 1) {
  const features = [];
  for (const t of trees) {
    const s = t.size, p = [t.x, t.y];
    const part = (kind, radius, base, height) => features.push({
      type: 'Feature', properties: { kind, group: t.group, tone: t.tone || 'green', base: base * s, height: height * s },
      geometry: { type: 'Polygon', coordinates: octagon(p, radius * s * scale) },
    });
    part('trunk', .22, 0, 2.6);   // canopies are round balls drawn by trees.js
  }
  return { type: 'FeatureCollection', features };
}

const LAMP_CELL_M = 26;

/** Lamppost positions on the curb side of sidewalks, with the arm pointing over the road. */
export function placeLamps({ centre, radius, index, buildings, scale = 1 }) {
  const lamps = [];
  const [cx, cy] = centre;
  const cell = LAMP_CELL_M;
  for (let ix = Math.floor((cx - radius) / cell); ix <= Math.floor((cx + radius) / cell); ix++) {
    for (let iy = Math.floor((cy - radius) / cell); iy <= Math.floor((cy + radius) / cell); iy++) {
      if (hash2(ix, iy, 11) > .8) continue;
      const p = [(ix + hash2(ix, iy, 12)) * cell, (iy + hash2(ix, iy, 13)) * cell];
      if (Math.hypot(p[0] - cx, p[1] - cy) > radius) continue;
      const near = index.nearest(p);
      if (!near.foot || near.edge > 10 * scale) continue;
      const out = near.width / 2 * scale + .6 * scale;
      const pos = [near.foot[0] + near.normal[0] * out, near.foot[1] + near.normal[1] * out];
      if (hitPolygon(pos, buildings)) continue;
      if (lamps.some(l => Math.hypot(l.x - pos[0], l.y - pos[1]) < 14 * scale)) continue;
      lamps.push({ x: pos[0], y: pos[1], arm: [-near.normal[0], -near.normal[1]] });
    }
  }
  return lamps;
}

/** Zebra crossings on each leg of every junction of three or more streets. */
export function placeCrosswalks({ centre, radius, roads, scale = 1 }) {
  const nodes = new Map();
  for (const road of roads) {
    if (road.width < 7 || road.width > 15) continue;          // streets, not alleys or motorways
    road.points.forEach((p, i) => {
      const key = `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`;
      if (!nodes.has(key)) nodes.set(key, { p, legs: [] });
      for (const j of [i - 1, i + 1]) {
        const q = road.points[j];
        if (!q) continue;
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (len < .5) continue;
        nodes.get(key).legs.push({ dir: [(q[0] - p[0]) / len, (q[1] - p[1]) / len], width: road.width, len });
      }
    });
  }
  const crossings = [];
  for (const { p, legs } of nodes.values()) {
    if (Math.hypot(p[0] - centre[0], p[1] - centre[1]) > radius) continue;
    const distinct = [];
    for (const leg of legs) if (!distinct.some(d => d.dir[0] * leg.dir[0] + d.dir[1] * leg.dir[1] > .94)) distinct.push(leg);
    if (distinct.length < 3) continue;
    const widest = Math.max(...distinct.map(l => l.width));
    for (const leg of distinct) {
      const along = (widest / 2 + 2.2) * scale;
      if (leg.len < along + 2 * scale) continue;
      crossings.push({ x: p[0] + leg.dir[0] * along, y: p[1] + leg.dir[1] * along, dir: leg.dir, width: leg.width });
    }
  }
  return crossings;
}

const toLngLat = points => [[...points, points[0]].map(fromMercator)];
/** Rectangle centred on `c`, `length` along `dir`, `width` across it (mercator metres). */
function rect(c, dir, length, width) {
  const n = [-dir[1], dir[0]], h = length / 2, w = width / 2;
  return toLngLat([[-h, -w], [h, -w], [h, w], [-h, w]].map(([a, b]) => [c[0] + dir[0] * a + n[0] * b, c[1] + dir[1] * a + n[1] * b]));
}

/**
 * Street furniture as one FeatureCollection: lamppost parts (extruded), their
 * ground shadows cast away from the sun, and crosswalk stripes.
 * `sun` = { azimuth, polar } in degrees (local frame, azimuth clockwise from north).
 */
export function streetFeatures(lamps, crossings, sun, scale = 1) {
  const features = [];
  const add = (kind, coordinates, props = {}) => features.push({ type: 'Feature', properties: { kind, ...props }, geometry: { type: 'Polygon', coordinates } });
  const away = (sun.azimuth + 180) * Math.PI / 180;
  const shadowDir = [Math.sin(away), Math.cos(away)];
  const reach = Math.tan(Math.min(80, Math.max(5, sun.polar)) * Math.PI / 180);
  for (const { x, y, arm } of lamps) {
    const p = [x, y];
    const at = d => [x + arm[0] * d * scale, y + arm[1] * d * scale];
    add('lamp', rect(p, [1, 0], .28 * scale, .28 * scale), { base: 0, height: 5.2 });
    add('lamp', rect(at(.75), arm, 1.5 * scale, .16 * scale), { base: 4.95, height: 5.12 });
    add('lamp', rect(at(1.45), arm, .62 * scale, .36 * scale), { base: 4.72, height: 5.08 });
    const length = 5.2 * reach * scale;
    const mid = [x + shadowDir[0] * length / 2, y + shadowDir[1] * length / 2];
    add('shadow', rect(mid, shadowDir, length, .3 * scale));
    const head = [at(1.45)[0] + shadowDir[0] * 4.9 * reach * scale, at(1.45)[1] + shadowDir[1] * 4.9 * reach * scale];
    add('shadow', rect(head, arm, .7 * scale, .42 * scale));
  }
  for (const { x, y, dir, width } of crossings) {
    const n = [-dir[1], dir[0]];
    const half = width / 2 - .4;
    for (let o = -half + .3; o <= half - .25; o += 1.1) {
      add('crosswalk', rect([x + n[0] * o * scale, y + n[1] * o * scale], dir, 2.8 * scale, .55 * scale));
    }
  }
  return { type: 'FeatureCollection', features };
}

// ---------- windows ----------

const SOURCE_TILE_M = 2 * Math.PI * R / 2 ** 14;   // building tiles are cut at z14
const onTileEdge = v => { const m = ((v + Math.PI * R) % SOURCE_TILE_M + SOURCE_TILE_M) % SOURCE_TILE_M; return m < .05 || SOURCE_TILE_M - m < .05; };
export const FLOOR_M = 3.2;
export const BAY_M = 3.3;

/** Which façade a building gets: none, a shopfront at street level, or a full window grid. */
export function facadeKind(seed) {
  const h = hash2(seed, 7, 31);
  return h < .28 ? 'none' : h < .5 ? 'shop' : 'grid';
}

/**
 * Window panes as thin boxes standing just proud of each real wall, fixed in
 * metres: one per bay (BAY_M) per floor (FLOOR_M). Walls created by tile
 * clipping and buildings at visited places are skipped.
 * `buildings`: [{ rings (mercator m), height, base, seed }].
 */
export function buildingWindows(buildings, { centre, radius, scale = 1, skip = () => false, max = 7000 }) {
  const features = [];
  const add = (corners, base, height) => features.push({ type: 'Feature', properties: { kind: 'window', base, height },
    geometry: { type: 'Polygon', coordinates: [[...corners, corners[0]].map(fromMercator)] } });
  for (const b of buildings) {
    const kind = facadeKind(b.seed);
    if (kind === 'none' || b.height - b.base < 2.8 || skip(b)) continue;
    const ring = b.rings[0];
    if (Math.hypot(ring[0][0] - centre[0], ring[0][1] - centre[1]) > radius) continue;
    let area = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) area += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
    const outward = area > 0 ? 1 : -1;                               // which side of each edge is outside
    const floors = Math.max(1, Math.floor((b.height - b.base) / FLOOR_M));
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1], c = ring[i];
      if ((a[0] === c[0] && onTileEdge(a[0])) || (a[1] === c[1] && onTileEdge(a[1]))) continue;
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]) / scale;      // ground metres
      if (len < 3) continue;
      const dir = [(c[0] - a[0]) / (len * scale), (c[1] - a[1]) / (len * scale)];
      const n = [dir[1] * outward, -dir[0] * outward];
      const bays = Math.floor(len / BAY_M);
      const margin = (len - bays * BAY_M) / 2;
      const pane = (along, width) => {
        const p0 = along - width / 2, p1 = along + width / 2;
        const at = (t, out) => [a[0] + (dir[0] * t + n[0] * out) * scale, a[1] + (dir[1] * t + n[1] * out) * scale];
        return [at(p0, -.03), at(p1, -.03), at(p1, .12), at(p0, .12)];
      };
      for (let k = 0; k < bays; k++) {
        const along = margin + (k + .5) * BAY_M;
        if (kind === 'shop') add(pane(along, 2.7), b.base + .45, b.base + 2.75);
        else for (let f = 0; f < floors; f++) add(pane(along, 1.25), b.base + f * FLOOR_M + .95, b.base + f * FLOOR_M + 2.35);
        if (features.length >= max) return features;
      }
    }
  }
  return features;
}

// ---------- images ----------

// ---------- installation ----------

const TREE_LAYERS = ['tree-trunks', 'tree-canopies', 'lampposts', 'lamp-shadows', 'crosswalks', 'building-windows'];
export const WINDOW_MIN_ZOOM = 16;
export const TREE_COLOURS = { green: '#6FB35A', orange: '#F0973C', trunk: '#4E5A76' };
export const LAMP_COLOURS = { lit: '#8499C0', shaded: '#4E5A76', shadow: '#2E3550' };

function addTreeLayers(map, canopies) {
  if (!map.getSource('trees')) map.addSource('trees', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  const before = map.getStyle().layers.find(layer => layer.type === 'symbol')?.id;
  const fade = ['interpolate', ['linear'], ['zoom'], TREE_MIN_ZOOM, 0, TREE_MIN_ZOOM + .5, 1];
  const common = { type: 'fill-extrusion', source: 'trees', minzoom: TREE_MIN_ZOOM };
  if (!map.getLayer('tree-trunks')) map.addLayer({ ...common, id: 'tree-trunks', filter: ['==', ['get', 'kind'], 'trunk'],
    paint: { 'fill-extrusion-color': TREE_COLOURS.trunk, 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-opacity': fade } }, before);
  if (!map.getLayer(canopies.id)) map.addLayer(canopies, before);
  // Street furniture: crosswalks and lamp shadows lie on the road (below the flat
  // building layer); lampposts are extruded with the trees.
  if (!map.getSource('street')) map.addSource('street', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  const ground = map.getLayer('building') ? 'building' : before;
  if (!map.getLayer('crosswalks')) map.addLayer({ id: 'crosswalks', type: 'fill', source: 'street', minzoom: TREE_MIN_ZOOM,
    filter: ['==', ['get', 'kind'], 'crosswalk'], paint: { 'fill-color': '#f7f8fb', 'fill-opacity': fade } }, ground);
  if (!map.getLayer('lamp-shadows')) map.addLayer({ id: 'lamp-shadows', type: 'fill', source: 'street', minzoom: TREE_MIN_ZOOM,
    filter: ['==', ['get', 'kind'], 'shadow'], paint: { 'fill-color': LAMP_COLOURS.shadow, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], TREE_MIN_ZOOM, 0, TREE_MIN_ZOOM + .5, .85] } }, ground);
  if (!map.getLayer('building-windows')) map.addLayer({ id: 'building-windows', type: 'fill-extrusion', source: 'street', minzoom: WINDOW_MIN_ZOOM,
    filter: ['==', ['get', 'kind'], 'window'], paint: { 'fill-extrusion-color': '#8fa6bd', 'fill-extrusion-base': ['get', 'base'],
      'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-vertical-gradient': false,
      'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], WINDOW_MIN_ZOOM, 0, WINDOW_MIN_ZOOM + .4, 1] } }, before);
  // Lit faces show #8499C0; the light's shading darkens the faces turned away towards #4E5A76.
  if (!map.getLayer('lampposts')) map.addLayer({ id: 'lampposts', type: 'fill-extrusion', source: 'street', minzoom: TREE_MIN_ZOOM,
    filter: ['==', ['get', 'kind'], 'lamp'], paint: { 'fill-extrusion-color': LAMP_COLOURS.lit, 'fill-extrusion-base': ['get', 'base'],
      'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-opacity': fade, 'fill-extrusion-vertical-gradient': false } }, before);
}

/** Installs windows + trees on the map. Returns a teardown function. */
export function installCityDetails(map, visitedPlaces = []) {
  const canopies = createCanopyLayer({ minzoom: TREE_MIN_ZOOM });

  let lastKey = '';
  const refresh = () => {
    if (!map.getSource('trees')) return;
    const zoom = map.getZoom();
    if (zoom < TREE_MIN_ZOOM) return;
    const c = map.getCenter();
    const centre = toMercator([c.lng, c.lat]);
    const scale = 1 / Math.cos(c.lat * Math.PI / 180);   // ground metres → mercator metres
    const radius = Math.min(700, Math.max(160, map.getContainer().clientHeight * 40075016 * Math.cos(c.lat * Math.PI / 180) / (512 * 2 ** zoom))) * scale;
    const [, azimuth = 210, polar = 30] = map.getLight()?.position || [];
    const key = `${Math.round(centre[0] / 60)},${Math.round(centre[1] / 60)},${Math.round(radius / 50)},${Math.round(azimuth / 5)},${Math.round(polar / 5)}`;
    if (key === lastKey) return;
    lastKey = key;
    const query = sourceLayer => map.querySourceFeatures('openmaptiles', { sourceLayer });
    const roads = query('transportation')
      .filter(f => ROAD_WIDTH_M[f.properties.class] && f.properties.brunnel !== 'tunnel')
      .flatMap(f => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [])
        .map(line => ({ points: line.map(toMercator), width: ROAD_WIDTH_M[f.properties.class] })));
    const parks = polygonsOf([...query('park'), ...query('landcover').filter(f => ['grass', 'wood'].includes(f.properties.class))]);
    const buildingFeatures = query('building').filter(f => f.properties.hide_3d !== true);
    const buildings = polygonsOf(buildingFeatures);
    const index = roadIndex(roads, scale);
    const trees = placeTrees({ centre, radius, roads, buildings, parks, scale, index });
    map.getSource('trees').setData(treeFeatures(trees, scale));
    canopies.setBalls(canopyBalls(trees, TREE_COLOURS, scale, (i, j) => hash2(Math.round(trees[i].x), Math.round(trees[i].y), 20 + j)));
    const lamps = placeLamps({ centre, radius, index, buildings, scale });
    const crossings = placeCrosswalks({ centre, radius, roads, scale });
    const street = streetFeatures(lamps, crossings, { azimuth, polar }, scale);
    if (zoom >= WINDOW_MIN_ZOOM) {
      const seen = new Set();
      const solids = [];
      for (const f of buildingFeatures) {
        const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
        for (const rings of polys) {
          const key = `${f.id}:${rings[0][0].map(v => v.toFixed(6))}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const height = Number(f.properties.render_height ?? f.properties.height ?? 8);
          solids.push({ rings: rings.map(r => r.map(toMercator)), height: Math.max(5, height), base: Number(f.properties.render_min_height ?? 0),
            seed: Number.isFinite(f.id) ? f.id : Math.round(toMercator(rings[0][0])[0]) });
        }
      }
      const placesMerc = visitedPlaces.map(p => toMercator([p.longitude, p.latitude]));
      const skip = b => placesMerc.some(p => inPolygon(p, b.rings));
      street.features.push(...buildingWindows(solids, { centre, radius: Math.min(radius, 320 * scale), scale, skip }));
    }
    map.getSource('street')?.setData(street);
  };

  const setup = () => { addTreeLayers(map, canopies); lastKey = ''; refresh(); };
  if (map.isStyleLoaded()) setup();
  map.on('style.load', setup);
  map.on('idle', refresh);

  // Gentle sway: the canopy shader offsets each ball by time; repaint ~15 fps while visible.
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const timer = setInterval(() => {
    if (reducedMotion.matches || document.hidden || map.getZoom() < TREE_MIN_ZOOM || !map.getLayer(canopies.id)) return;
    map.triggerRepaint();
  }, 66);

  return () => {
    clearInterval(timer);
    map.off('style.load', setup);
    map.off('idle', refresh);
    for (const id of TREE_LAYERS) if (map.getLayer(id)) map.removeLayer(id);
  };
}
