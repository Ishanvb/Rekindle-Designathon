import { createHistoryModel } from './location-history-model.js';
import { createFlightTrail } from './flight-trail.js';

const SOURCE = 'personal-location-history';
const LAYERS = ['personal-location-trail-glow', 'personal-location-trail'];
const EMPTY = { type: 'FeatureCollection', features: [] };

/** Input-driven personal demo history. No location access, routing API or idle animation. */
export function createLocationHistoryLayer({ controller, history, onPosition = () => {} }) {
  const map = controller.map;
  const container = map.getContainer();
  const screen = container.closest('.screen');
  const model = createHistoryModel(history);
  const flights = createFlightTrail(map);
  let time = null, position = model.atTime(null);
  let disposed = false, ready = false, timer = 0, lastWrite = -Infinity, lastVisibility = null;
  let dirty = false;
  const shown = () => container.dataset.mapScope !== 'friends' && !screen?.classList.contains('creation-open');

  function publishPosition() {
    if (!position) return;
    onPosition({ ...position });
    container.dataset.locationHistoryTime = time === null ? 'current' : new Date(position.timestamp).toISOString();
    container.dataset.locationHistoryMode = position.mode;
    container.dataset.locationHistoryLongitude = position.longitude.toFixed(6);
    container.dataset.locationHistoryLatitude = position.latitude.toFixed(6);
    container.dataset.locationHistoryAltitude = String(Math.round(position.altitude || 0));
  }

  function flush() {
    timer = 0;
    if (disposed || !ready || !dirty || !shown()) return;
    const route = time === null ? EMPTY : model.trail(time);
    map.getSource(SOURCE)?.setData(route);
    flights.setData(route, position);
    container.dataset.routeSegmentCount = String(route.features.length);
    container.dataset.routePointCount = String(route.features.reduce((count, feature) => count + feature.geometry.coordinates.length, 0));
    lastWrite = performance.now();
    dirty = false;
  }

  function queue() {
    if (disposed || !ready || !dirty || !shown() || timer) return;
    const remaining = 34 - (performance.now() - lastWrite);
    if (remaining <= 0) flush(); else timer = setTimeout(flush, remaining);
  }

  function syncVisibility() {
    if (disposed || !ready) return;
    const visible = shown();
    container.dataset.locationHistoryVisible = String(visible);
    if (visible !== lastVisibility) {
      for (const id of LAYERS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
      flights.setVisible(visible);
      lastVisibility = visible;
    }
    if (visible) queue();
  }

  function addLayers() {
    if (disposed) return;
    if (!map.getSource(SOURCE)) map.addSource(SOURCE, { type: 'geojson', data: EMPTY, lineMetrics: true, tolerance: .15 });
    const before = map.getStyle().layers.find(layer => layer.type === 'symbol')?.id;
    if (!map.getLayer(LAYERS[0])) map.addLayer({ id: LAYERS[0], type: 'line', source: SOURCE,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#168bff', 'line-width': ['case', ['==', ['get', 'mode'], 'flight'], 11, 7], 'line-blur': 3, 'line-opacity': .24 },
    }, before);
    if (!map.getLayer(LAYERS[1])) map.addLayer({ id: LAYERS[1], type: 'line', source: SOURCE,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-width': ['case', ['==', ['get', 'mode'], 'flight'], 3.2, 2.6],
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 6, ['case', ['==', ['get', 'mode'], 'flight'], .16, .95], 7, .95],
        'line-gradient': ['interpolate', ['linear'], ['line-progress'], 0, 'rgba(30,139,255,0)', .12, 'rgba(30,139,255,0.3)', .6, '#238eff', 1, '#74c3ff'],
      },
    }, before);
    flights.install(before);
    ready = true; lastVisibility = null; dirty = true;
    syncVisibility();
  }

  function setTime(nextTime) {
    if (disposed || (nextTime !== null && !Number.isFinite(nextTime))) return;
    const nextPosition = model.atTime(nextTime);
    if (!nextPosition) return;
    if (time === nextTime && position) {
      if (nextTime === null) publishPosition();
      return;
    }
    time = nextTime;
    position = nextPosition;
    publishPosition();
    dirty = true;
    if (nextTime === null) { clearTimeout(timer); timer = 0; flush(); }
    else queue();
  }

  map.on('style.load', addLayers);
  container.addEventListener('map-scope-change', syncVisibility);
  const observer = screen ? new MutationObserver(syncVisibility) : null;
  observer?.observe(screen, { attributes: true, attributeFilter: ['class'] });
  if (map.isStyleLoaded()) addLayers();
  publishPosition();

  function destroy() {
    if (disposed) return;
    disposed = true;
    clearTimeout(timer);
    observer?.disconnect();
    container.removeEventListener('map-scope-change', syncVisibility);
    map.off('style.load', addLayers);
    flights.destroy();
    for (const id of [...LAYERS].reverse()) if (map.getLayer(id)) map.removeLayer(id);
    if (map.getSource(SOURCE)) map.removeSource(SOURCE);
  }

  return { setTime, getPosition: () => position ? { ...position } : null, destroy };
}
