import { globeViewForMap, minimumGlobeZoomForMap } from './globe-view.js';

/** Camera diagnostics are useful, but unchanged attributes must not invalidate DOM styles. */
export function createCameraDiagnostics(map, container) {
  const values = new Map(), screen = container.closest('.screen');
  let globeClass = null;
  function set(key, value) {
    if (values.get(key) === value) return;
    values.set(key, value); container.dataset[key] = value;
  }
  function record() {
    const center = map.getCenter(), zoom = map.getZoom(), globe = globeViewForMap(map);
    set('zoom', zoom.toFixed(3)); set('longitude', center.lng.toFixed(5)); set('latitude', center.lat.toFixed(5));
    set('projection', String(map.getProjection()?.type || 'globe')); set('pitch', map.getPitch().toFixed(2));
    set('globeVisibility', globe.visibility.toFixed(3)); set('globeRadius', globe.apparentRadius.toFixed(1));
    set('cityLightScale', globe.cityScale.toFixed(3)); set('cityLightOpacity', globe.cityOpacity.toFixed(3));
    set('minZoom', minimumGlobeZoomForMap(map).toFixed(3)); set('sdkMinZoom', map.getMinZoom().toFixed(3));
    const nextGlobe = zoom < 6;
    if (nextGlobe !== globeClass) { globeClass = nextGlobe; screen?.classList.toggle('globe-view', nextGlobe); }
  }
  return { record, moving: value => set('moving', String(value)) };
}
