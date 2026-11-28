import { pitchForZoom, bearingForZoom } from './camera.js';

// Zoom-coupled view. The camera is top-down on the globe and tilts gradually
// as the user zooms in, reaching an isometric angle at street zoom
// (curve in camera.js). Zooming out always reverses it, back to bird's-eye.

/**
 * Pitch and bearing for moving from `fromZoom` to `zoom`. Pitch is absolute, so
 * zooming out always returns to top-down. The isometric turn is added as a
 * delta, so a rotation the user chose by hand is kept.
 */
export function viewForZoom({ zoom, fromZoom, bearing }) {
  return {
    pitch: pitchForZoom(zoom),
    bearing: bearing + bearingForZoom(zoom) - bearingForZoom(fromZoom),
  };
}

/**
 * Catches gestures that zoom without going through the map.js wheel handler
 * (pinch, double-click/tap, keyboard +/-). When the zoom settles, it eases
 * pitch and bearing onto the curve. The wheel handler instead animates them
 * together with the zoom. Returns a teardown function.
 */
export function installAutoTilt(map) {
  let fromZoom = map.getZoom();
  const onZoomStart = () => { fromZoom = map.getZoom(); };
  const onZoomEnd = event => {
    // Wheel zooms (map.js) and our own easing already carry the curve.
    if (event.autoTilt) { fromZoom = map.getZoom(); return; }
    const zoom = map.getZoom();
    const view = viewForZoom({ zoom, fromZoom, bearing: map.getBearing() });
    fromZoom = zoom;
    if (Math.abs(view.pitch - map.getPitch()) < .5 && Math.abs(view.bearing - map.getBearing()) < .5) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    map.easeTo({ ...view, duration: reducedMotion ? 0 : 500, easing: t => 1 - (1 - t) ** 3, essential: false }, { autoTilt: true });
  };
  map.on('zoomstart', onZoomStart);
  map.on('zoomend', onZoomEnd);
  return () => {
    map.off('zoomstart', onZoomStart);
    map.off('zoomend', onZoomEnd);
  };
}
